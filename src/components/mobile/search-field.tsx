import type { ComponentProps } from 'react'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'

/** Ô tìm nằm trên đầu màn, cho những màn mà việc chính là tìm. */
export const SearchField = ({ onSearch, ...props }: { onSearch: (text: string) => void } & ComponentProps<'input'>) => (
  <label className="m-search">
    <MagnifyingGlassIcon size={18} aria-hidden="true" />
    <input
      type="search"
      enterKeyHint="search"
      autoComplete="off"
      onChange={(e) => onSearch(e.target.value)}
      {...props}
    />
  </label>
)
