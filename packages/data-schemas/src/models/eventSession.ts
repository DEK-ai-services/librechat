import eventSessionSchema from '~/schema/eventSession';
import type * as t from '~/types';

export function createEventSessionModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.EventSession || mongoose.model<t.IEventSession>('EventSession', eventSessionSchema);
}
