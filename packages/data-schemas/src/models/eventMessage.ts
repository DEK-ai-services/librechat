import eventMessageSchema from '~/schema/eventMessage';
import type * as t from '~/types';

export function createEventMessageModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.EventMessage || mongoose.model<t.IEventMessage>('EventMessage', eventMessageSchema);
}
