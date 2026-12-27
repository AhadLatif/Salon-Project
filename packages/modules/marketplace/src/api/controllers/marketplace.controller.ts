import {
  respondOk,
  UnauthorizedError,
  validateBody,
  validateParams,
  validateQuery,
} from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import { marketplaceCities } from '../../application/marketplace-cities.js';
import type { CreatePublicAppointmentUseCase } from '../../application/use-cases/create-public-appointment.use-case.js';
import type { GetAvailabilityUseCase } from '../../application/use-cases/get-availability.use-case.js';
import type {
  GetBusinessListUseCase,
  GetBusinessProfileUseCase,
  SearchMarketplaceUseCase,
} from '../../application/use-cases/index.js';
import type { ListClientAppointmentsUseCase } from '../../application/use-cases/list-client-appointments.use-case.js';
import { createPublicAppointmentSchema } from '../dtos/create-public-appointment.schema.js';
import {
  availabilityParamsSchema,
  getAvailabilityQuerySchema,
} from '../dtos/get-availability.query.schema.js';
import {
  businessListQuerySchema,
  businessSlugParamsSchema,
} from '../dtos/public-business.schema.js';
import { searchMarketplaceQuerySchema } from '../dtos/search-marketplace.schema.js';

export class MarketplaceController {
  constructor(
    private readonly getBusinessProfileUseCase: GetBusinessProfileUseCase,
    private readonly getBusinessListUseCase: GetBusinessListUseCase,
    private readonly searchMarketplaceUseCase: SearchMarketplaceUseCase,
    private readonly getAvailabilityUseCase: GetAvailabilityUseCase,
    private readonly createPublicAppointmentUseCase: CreatePublicAppointmentUseCase,
    private readonly listClientAppointmentsUseCase?: ListClientAppointmentsUseCase,
  ) {}

  public listCities(_req: Request, res: Response): void {
    const cities = marketplaceCities.map(({ id, name, countryCode }) => ({
      id,
      name,
      countryCode,
    }));
    respondOk(res, 200, { cities });
  }

  /**
   * Health ping endpoint for the public marketplace routing tier.
   *
   * @http GET /api/v1/marketplace/ping
   * @headers
   *   - Authorization?: Bearer <accessToken>
   *
   * @flow
   *   Client -> optionalAuth -> MarketplaceController.ping -> respondOk
   *
   * @returns 200 OK { success: true, data: { message }, meta: {} }
   */
  public ping(req: Request, res: Response): void {
    respondOk(
      res,
      200,
      req.user
        ? { message: 'Pong! Welcome back logged-in user' }
        : { message: 'Pong! Welcome anonymous guest' },
    );
  }

  /**
   * Retrieves a published salon business profile and its branches by slug.
   *
   * @http GET /api/v1/marketplace/businesses/:slug
   * @params
   *   - :slug (string, unique business slug)
   *
   * @flow
   *   Client -> optionalAuth -> MarketplaceController.getBusinessBySlug
   *          -> GetBusinessProfileUseCase.execute
   *          -> MarketplaceQueryService.getBusinessProfileBySlug
   *
   * @returns 200 OK { success: true, data: { id, slug, name, branches: [ ... ] }, meta: {} }
   * @throws 404 Not Found (Business does not exist or is unpublished)
   */
  public async getBusinessBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = validateParams(
        businessSlugParamsSchema,
        req.params,
        'Invalid business slug',
      );
      const profile = await this.getBusinessProfileUseCase.execute(slug);

      respondOk(res, 200, profile);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves a paginated directory of published businesses.
   *
   * @http GET /api/v1/marketplace/businesses
   * @query
   *   - limit?: number (default 20, max 50)
   *   - offset?: number (default 0)
   *
   * @flow
   *   Client -> optionalAuth -> MarketplaceController.listBusinesses
   *          -> validateQuery(businessListQuerySchema)
   *          -> GetBusinessListUseCase.execute
   *          -> MarketplaceQueryService.listBusinesses
   *
   * @returns 200 OK { success: true, data: [ ... ], meta: { total, limit, offset } }
   * @throws 400 Bad Request (Invalid pagination query parameters)
   */
  public async listBusinesses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = validateQuery(businessListQuerySchema, req.query);
      const result = await this.getBusinessListUseCase.execute(query.limit, query.offset);

      respondOk(res, 200, result.items, {
        total: result.total,
        limit: query.limit,
        offset: query.offset,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Searches published salon branches using geographic radius, name matching, and city filters.
   *
   * @http GET /api/v1/marketplace/search
   * @query
   *   - lat?: number (-90 to 90)
   *   - lng?: number (-180 to 180)
   *   - radius?: number (meters, default 10000)
   *   - q?: string (search term, min 3 chars)
   *   - city?: string
   *   - sort?: 'distance' | 'newest'
   *   - page?: number (default 1, max 10)
   *   - limit?: number (default 20, max 50)
   *
   * @flow
   *   Client -> optionalAuth -> MarketplaceController.search
   *          -> validateQuery(searchMarketplaceQuerySchema)
   *          -> SearchMarketplaceUseCase.execute
   *          -> MarketplaceQueryService.search
   *
   * @returns 200 OK { success: true, data: [ ... ], meta: { total, limit, offset } }
   * @throws 400 Bad Request (Invalid search parameters)
   */
  public async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = validateQuery(searchMarketplaceQuerySchema, req.query);
      if (query.lat !== undefined || query.viewport)
        res.setHeader('Cache-Control', 'private, no-store');
      const result = await this.searchMarketplaceUseCase.execute(query);

      respondOk(res, 200, result.items, {
        total: result.total,
        limit: query.limit,
        offset: (query.page - 1) * query.limit,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves available time slots for a service at a specific branch and date.
   *
   * @http GET /api/v1/marketplace/public/businesses/:businessId/services/:serviceId/availability
   * @params
   *   - :businessId (UUID)
   *   - :serviceId (UUID)
   * @query
   *   - branchId: string (UUID)
   *   - date: string (YYYY-MM-DD)
   *   - staffMemberId?: string (UUID)
   *
   * @flow
   *   Client -> optionalAuth -> MarketplaceController.getAvailability
   *          -> validateQuery(getAvailabilityQuerySchema)
   *          -> GetAvailabilityUseCase.execute
   *          -> IAppointmentBookingPort.getAvailableSlots
   *
   * @returns 200 OK { success: true, data: { slots: [ ... ] }, meta: { totalSlots, date } }
   * @throws 400 Bad Request (Invalid parameters or impossible date)
   */
  public async getAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId, serviceId } = validateParams(
        availabilityParamsSchema,
        req.params,
        'Invalid availability parameters',
      );
      const query = validateQuery(
        getAvailabilityQuerySchema,
        req.query,
        'Invalid availability query',
      );

      const slots = await this.getAvailabilityUseCase.execute({
        businessId,
        serviceId,
        branchId: query.branchId,
        date: query.date,
        staffMemberId: query.staffMemberId,
        additionalServiceIds: query.additionalServiceIds?.split(','),
      });

      respondOk(
        res,
        200,
        { slots },
        {
          totalSlots: slots.length,
          date: query.date,
        },
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Reserves an appointment for an authenticated marketplace customer.
   *
   * @http POST /api/v1/marketplace/public/appointments
   * @headers
   *   - Authorization: Bearer <accessToken>
   * @body
   *   - businessId: string (UUID)
   *   - branchId: string (UUID)
   *   - customerFirstName: string
   *   - customerLastName?: string
   *   - customerPhoneNumber?: string
   *   - scheduledStartAt: ISO 8601 date-time
   *   - segments: Array<{ serviceId, staffMemberId, notes? }>
   *
   * @flow
   *   Client -> authMiddleware -> MarketplaceController.create
   *          -> validateBody(createPublicAppointmentSchema)
   *          -> CreatePublicAppointmentUseCase.execute
   *          -> IAppointmentBookingPort.reserveBooking
   *
   * @returns 201 Created { success: true, data: { appointment: { ... } }, meta: {} }
   * @throws 400 Bad Request (Validation failure)
   * @throws 401 Unauthorized (Authentication required)
   * @throws 409 Conflict (Slot collision or double-booking)
   */
  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const customerEmail = req.user?.email;
      if (!userId || !customerEmail) {
        throw new UnauthorizedError('Authentication required to book an appointment');
      }

      const body = validateBody(
        createPublicAppointmentSchema,
        req.body,
        'Invalid public appointment request',
      );

      const appointment = await this.createPublicAppointmentUseCase.execute({
        businessId: body.businessId,
        branchId: body.branchId,
        userId,
        customerEmail,
        customerFirstName: body.customerFirstName,
        customerLastName: body.customerLastName,
        customerPhoneNumber: body.customerPhoneNumber,
        scheduledStartAt: body.scheduledStartAt.toISOString(),
        segments: body.segments,
      });

      respondOk(res, 201, { appointment }, {});
    } catch (error) {
      next(error);
    }
  }

  /**
   * Lists the authenticated client's marketplace appointments (upcoming & past).
   *
   * @http GET /api/v1/marketplace/public/appointments
   */
  public async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        throw new UnauthorizedError('Authentication required to view appointments');
      }

      const appointments = (await this.listClientAppointmentsUseCase?.execute(userId)) ?? [];
      respondOk(res, 200, { appointments }, { total: appointments.length });
    } catch (error) {
      next(error);
    }
  }
}
