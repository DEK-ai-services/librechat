import eventEngagementSchema from '~/schema/eventEngagement';
import type * as t from '~/types';

export function createEventEngagementModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.EventEngagement || mongoose.model<t.IEventEngagement>('EventEngagement', eventEngagementSchema);
}
