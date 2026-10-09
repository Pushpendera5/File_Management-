import React, { useEffect, useMemo, useRef, useState } from 'react';

const toText = (value) => (value == null ? '' : String(value));

export default function SearchableSelect({
  id,
  value,
  options,
  placeholder = 'Type to search...',
  noResultsText = 'No record found',
  onChange,
  required = false,
  disabled = false
}) {
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const normalizedOptions = useMemo(
    () => (Array.isArray(options) ? options : []).map((opt) => ({
      value: toText(opt.value),
      label: toText(opt.label)
    })),
    [options]
  );

  const selectedLabel = useMemo(() => {
    const selected = normalizedOptions.find((opt) => opt.value === toText(value));
    return selected ? selected.label : '';
  }, [normalizedOptions, value]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(-1);
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [normalizedOptions, query]);

  const displayValue = open ? query : selectedLabel;

  const selectByIndex = (index) => {
    if (index < 0 || index >= filtered.length) return;
    const picked = filtered[index];
    onChange(picked.value);
    setQuery('');
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (event) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }

    if (event.key === 'Enter') {
      if (open && activeIndex >= 0) {
        event.preventDefault();
        selectByIndex(activeIndex);
      }
      return;
    }

    if (event.key === 'Escape') {
      setOpen(false);
      setQuery('');
      setActiveIndex(-1);
    }
  };

  return (
    <div className="position-relative" ref={containerRef} style={{ zIndex: open ? 9999 : 'auto', overflow: 'visible' }}>
      <input
        id={id}
        ref={inputRef}
        type="text"
        className="form-control rounded-0 bg-white"
        placeholder={placeholder}
        value={displayValue}
        required={required && !value}
        disabled={disabled}
        style={{ backgroundColor: '#fff' }}
        onFocus={() => {
          setOpen(true);
          setQuery('');
          setActiveIndex(-1);
        }}
        onChange={(event) => {
          setOpen(true);
          setQuery(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
        autoComplete="off"
      />

      {open && (
        <div
          className="position-absolute w-100 bg-white border shadow-sm"
          style={{ zIndex: 10000, maxHeight: '220px', overflowY: 'auto', left: 0, right: 0 }}
        >
          {filtered.length === 0 && (
            <div className="px-2 py-2 text-muted small">{noResultsText}</div>
          )}

          {filtered.map((opt, index) => (
            <button
              key={opt.value}
              type="button"
              className={`w-100 text-start border-0 px-2 py-2 small ${index === activeIndex ? 'bg-light' : 'bg-white'}`}
              onMouseDown={(event) => {
                event.preventDefault();
                onChange(opt.value);
                setOpen(false);
                setQuery('');
                setActiveIndex(-1);
              }}
              style={{ backgroundColor: index === activeIndex ? '#f8f9fa' : '#fff' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
