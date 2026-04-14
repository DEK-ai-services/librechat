import cdpPointSchema from '~/schema/cdpPoint';
import type * as t from '~/types';

export function createCDPPointModel(mongoose: typeof import('mongoose')) {
  return mongoose.models.CDPPoint || mongoose.model<t.ICDPPoint>('CDPPoint', cdpPointSchema);
}
