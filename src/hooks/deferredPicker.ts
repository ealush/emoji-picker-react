// Optional runtime paths share one async asset to keep initial load and
// the package file count bounded. Neither helper imports React at runtime.
export { createSearchHighlight } from './searchHighlight';
export {
  normalizeLoaderResult,
  trustValidatedDataset,
} from '../data-core/normalizeLoaderResult';
