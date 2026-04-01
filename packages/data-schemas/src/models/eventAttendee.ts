import eventAttendeeSchema from '~/schema/eventAttendee';
import type * as t from '~/types';

export function createEventAttendeeModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.EventAttendee || mongoose.model<t.IEventAttendee>('EventAttendee', eventAttendeeSchema);
}
