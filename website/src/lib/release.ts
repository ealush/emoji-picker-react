import { version } from '../../../package.json';

export { version };

// A build of a pre-5 package version warns about it in the recipe prompts.
export const isV5Preview = Number(version.split('.')[0]) < 5;
