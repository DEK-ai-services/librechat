import eventSchema from '~/schema/event';
import type * as t from '~/types';

/**
 * Creates or returns the Event model
 */
export function createEventModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.Event || mongoose.model<t.IEvent>('Event', eventSchema);
}
