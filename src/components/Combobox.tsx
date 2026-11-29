import { useId, useMemo, useState, type KeyboardEvent } from 'react'

export interface ComboOption {
  value: string
  hint?: string
}

interface Props {
  id: string
  value: string
  onChange: (text: string) => void
  /** Appelé quand une suggestion est choisie (clic, toucher ou Entrée) */
  onSelect?: (option: ComboOption) => void
  options: ComboOption[]
  placeholder?: string
  required?: boolean
  maxItems?: number
}

/** Champ de saisie avec liste de suggestions filtrée, utilisable au doigt et au clavier. */
export default function Combobox({ id, value, onChange, onSelect, options, placeholder, required, maxItems = 8 }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()

  const shown = useMemo(() => {
    const q = value.toLowerCase().trim()
    const list = q ? options.filter((o) => o.value.toLowerCase().includes(q)) : options
    return list.slice(0, maxItems)
  }, [options, value, maxItems])

  function choose(o: ComboOption) {
    onChange(o.value)
    onSelect?.(o)
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(shown.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && open && active >= 0 && shown[active]) {
      e.preventDefault()
      choose(shown[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const expanded = open && shown.length > 0

  return (
    <div className="relative">
      <input
        id={id}
        className="input"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg py-1"
        >
          {shown.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // onMouseDown (et non onClick) : se déclenche avant le blur du champ, sinon la liste se fermerait avant le choix
              onMouseDown={(e) => {
                e.preventDefault()
                choose(o)
              }}
              className={`flex items-center justify-between gap-3 px-3.5 py-3 text-sm cursor-pointer ${i === active ? 'bg-terracotta-50' : 'hover:bg-stone-50'}`}
            >
              <span className="truncate">{o.value}</span>
              {o.hint && <span className="text-xs font-semibold text-terracotta-700 whitespace-nowrap">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
