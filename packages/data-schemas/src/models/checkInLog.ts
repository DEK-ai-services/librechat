import checkInLogSchema from '~/schema/checkInLog';
import type * as t from '~/types';

export function createCheckInLogModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.CheckInLog || mongoose.model<t.ICheckInLog>('CheckInLog', checkInLogSchema);
}
