import sdk from './sdk/package.json' with { type: 'json' }
import { packageWorker } from './package-worker.mjs'

export default packageWorker(sdk.version)
