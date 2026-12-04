import { forgetCodegen, removeUploads } from './cleanup.ts';

/** After the suite: the dev server migrates its own database on its next start, the uploads go. */
export default function globalTeardown() {
  forgetCodegen();
  removeUploads();
}
