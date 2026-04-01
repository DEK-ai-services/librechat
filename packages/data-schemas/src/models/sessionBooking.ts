import sessionBookingSchema from '~/schema/sessionBooking';
import type * as t from '~/types';

export function createSessionBookingModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.SessionBooking || mongoose.model<t.ISessionBooking>('SessionBooking', sessionBookingSchema);
}
