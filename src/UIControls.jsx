import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// Stable component types keep existing table DOM when unrelated dialogs update.
export const Badge = memo(function Badge({label,color,background}) {
  return <span className="ui-badge" style={{background,color,'--tone':color,padding:'2px 10px',borderRadius:20,fontSize:11,fontWeight:700,whiteSpace:'nowrap'}}>{label}</span>;
});

export function Btn(props) {
  return <button {...props} style={{border:'none',borderRadius:8,padding:'9px 18px',fontWeight:700,cursor:'pointer',fontSize:13,...props.style}}/>;
}

export function MultiFilter({label, allLabel, selected, onChange, options, style}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const panelId = useId();
  const selectedLabel = options.find(option => option.value === selected[0])?.label;

  // Preserve the menu's viewport fitting, including right-to-left layouts.
  useLayoutEffect(() => {
    if (!open) return;
    const fitMenu = () => {
      const menu = menuRef.current;
      if (!menu) return;
      menu.style.translate = 'none';
      const {left, right} = menu.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const shift = left < 16 ? 16 - left : right > viewportWidth - 16 ? viewportWidth - 16 - right : 0;
      menu.style.translate = `${shift}px 0`;
    };
    fitMenu();
    window.addEventListener('resize', fitMenu);
    return () => window.removeEventListener('resize', fitMenu);
  }, [open, label, selected.length]);

  // Closing native <details> from blur can hide a label's checkbox halfway
  // through its click. Track outside interactions instead, including touch.
  useEffect(() => {
    if (!open) return;
    const closeOutside = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [open]);

  const closeOnEscape = event => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={rootRef} style={{position:'relative'}} onKeyDown={closeOnEscape}>
      <button ref={triggerRef} type="button" aria-expanded={open} aria-controls={panelId}
        onClick={()=>setOpen(value=>!value)}
        style={{...style,cursor:'pointer',display:'flex',alignItems:'center',gap:8,textAlign:'start'}}>
        <span>{selected.length > 1 ? `${label} (${selected.length})` : selectedLabel ?? allLabel}</span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && <div ref={menuRef} id={panelId} role="group" aria-label={label} style={{
        ...style, position:'absolute', insetInlineStart:0, marginTop:4, zIndex:5,
        minWidth:'min(100%, calc(100vw - 32px))', width:'max-content', maxWidth:'min(250px, calc(100vw - 32px))',
        boxSizing:'border-box', overflowWrap:'anywhere',
        maxHeight:240, overflowY:'auto', boxShadow:'0 6px 20px #0002',
      }}>
        <button type="button" onClick={()=>onChange([])} style={{
          display:'block', width:'100%', textAlign:'start', padding:'6px 0',
          background:'transparent', border:0, color:'inherit', font:'inherit', cursor:'pointer',
          fontWeight:selected.length ? 400 : 700,
        }}>{allLabel}</button>
        {options.map(({value,label:optionLabel})=>(
          <label key={value} style={{display:'flex',alignItems:'center',gap:8,padding:'6px 0',cursor:'pointer'}}>
            <input type="checkbox" checked={selected.includes(value)} onChange={event=>{
              onChange(event.target.checked ? [...selected,value] : selected.filter(item=>item!==value));
            }} />
            {optionLabel}
          </label>
        ))}
      </div>}
    </div>
  );
}
