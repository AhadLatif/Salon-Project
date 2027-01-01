import type { Database } from '@salon/database';
import type { RequestHandler } from 'express';
import { Router } from 'express';
import { MarketplaceController } from './api/controllers/marketplace.controller.js';
import { MarketplacePlacesController } from './api/controllers/marketplace-places.controller.js';
import type { IAppointmentBookingPort } from './application/ports/marketplace-booking-port.js';
import type { IMarketplaceMediaUrlResolver } from './application/ports/marketplace-media-url.port.js';
import type { MarketplacePlaceLookup } from './application/ports/marketplace-place-lookup.port.js';
import { CreatePublicAppointmentUseCase } from './application/use-cases/create-public-appointment.use-case.js';
import { GetAvailabilityUseCase } from './application/use-cases/get-availability.use-case.js';
import {
  GetBusinessListUseCase,
  GetBusinessProfileUseCase,
  SearchMarketplaceUseCase,
} from './application/use-cases/index.js';
import { ListClientAppointmentsUseCase } from './application/use-cases/list-client-appointments.use-case.js';
import { SuggestMarketplacePlacesUseCase } from './application/use-cases/suggest-marketplace-places.use-case.js';
import { MarketplaceQueryService } from './infrastructure/services/marketplace-query.service.js';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
      };
    }
  }
}

export interface MarketplaceModuleDependencies {
  /** Strictly authenticates Bearer tokens, preserving TOKEN_EXPIRED vs UNAUTHORIZED semantics. */
  authMiddleware: RequestHandler;
  /** Populates req.user if a valid Bearer token is provided without failing unauthenticated requests. */
  optionalAuth: RequestHandler;
  /** Cross-module booking contract (availability + booking). */
  appointmentBookingPort: IAppointmentBookingPort;
  database: Database;
  /** Optional discovery rate limiter applied exclusively to read/discovery routes (M-10). */
  discoveryRateLimiter?: RequestHandler;
  /** Optional booking rate limiter applied after authMiddleware on POST /public/appointments (M-10). */
  bookingRateLimiter?: RequestHandler;
  /** Optional media URL resolver for hydrating logos, covers, galleries, avatars & portfolios. */
  mediaUrlResolver?: IMarketplaceMediaUrlResolver;
  places?: {
    lookup: MarketplacePlaceLookup;
    rateLimiter: RequestHandler;
  };
}

export interface MarketplaceModule {
  marketplaceRouter: Router;
  publicBranches: Pick<MarketplaceQueryService, 'isBranchPubliclyBookable'>;
}

export function createMarketplaceModule(deps: MarketplaceModuleDependencies): MarketplaceModule {
  // Fail-closed security boundary: never mount mutation endpoints without strict JWT verification.
  if (!deps.authMiddleware) {
    throw new Error(
      'Security misconfiguration: authMiddleware is required for marketplace booking routes',
    );
  }
  if (!deps.optionalAuth) {
    throw new Error(
      'Security misconfiguration: optionalAuth is required for marketplace discovery routes',
    );
  }

  const marketplaceRouter = Router();
  const queryService = new MarketplaceQueryService(deps.database, deps.mediaUrlResolver);

  const getBusinessProfileUseCase = new GetBusinessProfileUseCase(queryService);
  const getBusinessListUseCase = new GetBusinessListUseCase(queryService);
  const searchMarketplaceUseCase = new SearchMarketplaceUseCase(queryService);

  // Public discovery and booking use cases (availability lookups and marketplace appointments).
  const getAvailabilityUseCase = new GetAvailabilityUseCase(
    queryService,
    deps.appointmentBookingPort,
  );
  const createPublicAppointmentUseCase = new CreatePublicAppointmentUseCase(
    queryService,
    deps.appointmentBookingPort,
  );
  const listClientAppointmentsUseCase = new ListClientAppointmentsUseCase(
    queryService,
    deps.appointmentBookingPort,
  );
  const controller = new MarketplaceController(
    getBusinessProfileUseCase,
    getBusinessListUseCase,
    searchMarketplaceUseCase,
    getAvailabilityUseCase,
    createPublicAppointmentUseCase,
    listClientAppointmentsUseCase,
  );

  const discoveryMiddlewares: RequestHandler[] = deps.discoveryRateLimiter
    ? [deps.discoveryRateLimiter, deps.optionalAuth]
    : [deps.optionalAuth];

  const bookingMiddlewares: RequestHandler[] = deps.bookingRateLimiter
    ? [deps.authMiddleware, deps.bookingRateLimiter]
    : [deps.authMiddleware];

  // Public router: unauthenticated by default so marketplace visitors can browse freely.
  marketplaceRouter.get('/ping', ...discoveryMiddlewares, controller.ping.bind(controller));
  marketplaceRouter.get(
    '/businesses/:slug',
    ...discoveryMiddlewares,
    controller.getBusinessBySlug.bind(controller),
  );
  marketplaceRouter.get(
    '/businesses',
    ...discoveryMiddlewares,
    controller.listBusinesses.bind(controller),
  );
  marketplaceRouter.get('/cities', ...discoveryMiddlewares, controller.listCities.bind(controller));
  marketplaceRouter.get('/search', ...discoveryMiddlewares, controller.search.bind(controller));
  if (deps.places) {
    const places = new MarketplacePlacesController(
      new SuggestMarketplacePlacesUseCase(deps.places.lookup),
    );
    marketplaceRouter.get('/starting-city', ...discoveryMiddlewares, places.startingCity);
    marketplaceRouter.get(
      '/place-suggestions',
      ...discoveryMiddlewares,
      deps.places.rateLimiter,
      places.list,
    );
  }

  // Public booking router: availability checks remain accessible to guests,
  // while appointment reservation requires an authenticated customer identity.
  const publicRouter = Router();
  publicRouter.get(
    '/businesses/:businessId/services/:serviceId/availability',
    ...discoveryMiddlewares,
    controller.getAvailability.bind(controller),
  );
  publicRouter.get('/appointments', ...bookingMiddlewares, controller.listMine.bind(controller));
  publicRouter.post('/appointments', ...bookingMiddlewares, controller.create.bind(controller));
  marketplaceRouter.use('/public', publicRouter);

  return { marketplaceRouter, publicBranches: queryService };
}
export * from './api/controllers/index.js';
export * from './api/docs/index.js';
