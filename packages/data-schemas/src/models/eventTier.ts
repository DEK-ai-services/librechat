import eventTierSchema from '~/schema/eventTier';
import type * as t from '~/types';

export function createEventTierModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.EventTier || mongoose.model<t.IEventTier>('EventTier', eventTierSchema);
}
