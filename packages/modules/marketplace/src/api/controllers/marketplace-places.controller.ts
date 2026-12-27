import { respondOk, validateQuery } from '@salon/shared';
import type { Request, Response } from 'express';
import type { SuggestMarketplacePlacesUseCase } from '../../application/use-cases/suggest-marketplace-places.use-case.js';
import { marketplacePlaceQuery } from '../dtos/marketplace-place.schema.js';

export class MarketplacePlacesController {
  constructor(private readonly suggestPlaces: SuggestMarketplacePlacesUseCase) {}

  public startingCity = async (req: Request, res: Response): Promise<void> => {
    if (res.destroyed) return;
    res.setHeader('Cache-Control', 'private, no-store');
    const request = new AbortController();
    const cancel = () => request.abort();
    res.once('close', cancel);
    try {
      const city = await this.suggestPlaces.startingCity(req.ip ?? '', request.signal);
      if (!request.signal.aborted) respondOk(res, 200, { city });
    } finally {
      res.off('close', cancel);
    }
  };

  public list = async (req: Request, res: Response): Promise<void> => {
    const query = validateQuery(marketplacePlaceQuery, req.query);
    if (res.destroyed) return;
    res.setHeader('Cache-Control', 'private, no-store');
    const request = new AbortController();
    const cancel = () => request.abort();
    res.once('close', cancel);
    try {
      const suggestions = await this.suggestPlaces.execute(query, request.signal);
      if (!request.signal.aborted) respondOk(res, 200, { suggestions });
    } catch (error) {
      if (!request.signal.aborted) throw error;
    } finally {
      res.off('close', cancel);
    }
  };
}
