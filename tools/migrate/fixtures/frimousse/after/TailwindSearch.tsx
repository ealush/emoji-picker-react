import '../shadcn.css';
import { Root, Search } from 'emoji-picker-react/primitives';

// The built-in search box under Tailwind's preflight, in the guide's layer order.
export function TailwindSearch() {
  return (
    <Root cssLayer="epr">
      <Search />
    </Root>
  );
}
