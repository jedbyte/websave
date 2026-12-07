import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  FolderOpen,
  Question,
  SignOut,
  Moon,
  Plus,
  MagnifyingGlass,
  Sun,
  List,
  X
} from '@phosphor-icons/react';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from './BrandLogo';

export default function Taskbar({
  nav,
  active,
  setActive,
  counts,
  onNewCollection,
  onOpenPalette,
  onStartTour,
  onLogout,
  isHidden
}) {
  const { isDark, toggleTheme } = useTheme();
  const pillRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [scroll, setScroll] = useState({ show: false, trackW: 0, thumbW: 0, thumbX: 0 });
  const [hamburgerOpen, setHamburgerOpen] = useState(false);

  const measure = useCallback(() => {
    const el = pillRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const show = maxScroll > 1;
    const trackW = el.clientWidth;
    const thumbW = show ? Math.max(28, Math.round(trackW * (el.clientWidth / el.scrollWidth))) : 0;
    const thumbX = show && maxScroll > 0 ? Math.round((el.scrollLeft / maxScroll) * (trackW - thumbW)) : 0;
    setScroll((prev) =>
      prev.show === show && prev.trackW === trackW && prev.thumbW === thumbW && prev.thumbX === thumbX
        ? prev
        : { show, trackW, thumbW, thumbX }
    );
  }, []);

  // Track size/position changes: element resize, window resize, and scrolling.
  useEffect(() => {
    measure();
    const el = pillRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  // Re-measure whenever the set of taskbar items changes.
  useEffect(() => {
    measure();
  }, [nav, isHidden, counts, measure]);

  const scrollToClientX = (clientX) => {
    const track = trackRef.current;
    const el = pillRef.current;
    if (!track || !el) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    el.scrollLeft = ratio * (el.scrollWidth - el.clientWidth);
    measure();
  };

  const onTrackPointerDown = (e) => {
    e.preventDefault();
    dragRef.current = e.pointerId;
    try { trackRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    scrollToClientX(e.clientX);
  };
  const onTrackPointerMove = (e) => {
    if (dragRef.current !== e.pointerId) return;
    scrollToClientX(e.clientX);
  };
  const endDrag = (e) => {
    if (dragRef.current !== e.pointerId) return;
    dragRef.current = null;
    try { trackRef.current?.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const selectNav = (id) => {
    setActive(id);
    setHamburgerOpen(false);
  };

  const Item = ({ icon: Icon, label, onClick, isActive, badge, danger, dataTour }) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      data-tour={dataTour}
      aria-current={isActive ? 'page' : undefined}
      className={`taskbar-item${isActive ? ' active' : ''}${danger ? ' danger' : ''}`}
    >
      <Icon className="w-[18px] h-[18px] shrink-0" />
      <span className="taskbar-item-label">{label}</span>
      <span className="taskbar-badge">{typeof badge === 'number' && badge > 0 ? badge : ''}</span>
    </button>
  );

  const show = (id) => !isHidden(id);

  const scrollPercent = scroll.trackW > scroll.thumbW
    ? Math.round((scroll.thumbX / (scroll.trackW - scroll.thumbW)) * 100)
    : 0;

  // Items that always show on mobile
  const alwaysVisibleItems = [
    { id: 'search', Icon: MagnifyingGlass, label: 'Search', dataTour: 'taskbar-search', onClick: () => onOpenPalette?.() },
    { id: 'spaces', Icon: FolderOpen, label: 'Spaces', dataTour: 'taskbar-spaces', isActive: active === 'spaces', onClick: () => setActive('spaces') },
    { id: 'theme', Icon: isDark ? Sun : Moon, label: isDark ? 'Light mode' : 'Dark mode', dataTour: 'taskbar-theme', onClick: toggleTheme }
  ];

  // Items that go in hamburger on mobile
  const hamburgerItems = [
    { id: 'newCollection', Icon: Plus, label: 'New collection', dataTour: 'taskbar-new-collection', onClick: () => { onNewCollection?.(); setHamburgerOpen(false); }, show: show('newCollection') },
    { id: 'tour', Icon: Question, label: 'Quick tour', dataTour: 'taskbar-tour', onClick: () => { onStartTour?.(); setHamburgerOpen(false); }, show: show('tour') },
    ...nav.map(([id, label, Icon]) => ({
      id,
      Icon,
      label,
      dataTour: `nav-${id}`,
      isActive: active === id,
      badge: counts?.[id],
      onClick: () => selectNav(id),
      show: show(id)
    })),
    { id: 'logout', Icon: SignOut, label: 'Log out', dataTour: 'taskbar-logout', danger: true, onClick: () => { onLogout?.(); setHamburgerOpen(false); }, show: !!onLogout }
  ].filter(item => item.show);

  return (
    <>
      <div className="taskbar-base">
        <BrandLogo className="h-7 w-auto" />
      </div>
      <div className="taskbar">

      <div className="taskbar-pill" id="taskbar-pill" ref={pillRef} onScroll={measure}>
        {/* Always visible items on all screen sizes */}
        {alwaysVisibleItems.map((item) => (
          item.show !== false && (
            <Item
              key={item.id}
              icon={item.Icon}
              label={item.label}
              dataTour={item.dataTour}
              isActive={item.isActive}
              badge={item.badge}
              danger={item.danger}
              onClick={item.onClick}
            />
          )
        ))}

        {/* Hamburger button (mobile only) */}
        <button
          type="button"
          className="taskbar-hamburger"
          onClick={() => setHamburgerOpen(!hamburgerOpen)}
          aria-label={hamburgerOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={hamburgerOpen}
        >
          {hamburgerOpen ? <X className="w-[18px] h-[18px]" /> : <List className="w-[18px] h-[18px]" />}
        </button>

        <span className="taskbar-divider" aria-hidden="true" />

        {/* Desktop-only items (hidden on mobile via CSS) */}
        {show('newCollection') && (
          <Item
            icon={Plus}
            label="New collection"
            dataTour="taskbar-new-collection"
            className="hamburger-item"
            onClick={() => onNewCollection?.()}
          />
        )}
        {show('tour') && (
          <Item
            icon={Question}
            label="Quick tour"
            dataTour="taskbar-tour"
            className="hamburger-item"
            onClick={() => onStartTour?.()}
          />
        )}

        {nav.map(([id, label, Icon]) => (
          <Item
            key={id}
            icon={Icon}
            label={label}
            dataTour={`nav-${id}`}
            isActive={active === id}
            badge={counts?.[id]}
            className="hamburger-item"
            onClick={() => selectNav(id)}
          />
        ))}

        <span className="taskbar-divider" aria-hidden="true" />

        {onLogout && (
          <Item
            icon={SignOut}
            label="Log out"
            dataTour="taskbar-logout"
            danger
            className="hamburger-item"
            onClick={() => onLogout()}
          />
        )}
      </div>

      {scroll.show && (
        <div
          className="taskbar-scrollbar"
          ref={trackRef}
          style={{ width: `${scroll.trackW}px` }}
          onPointerDown={onTrackPointerDown}
          onPointerMove={onTrackPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          role="scrollbar"
          aria-controls="taskbar-pill"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={scrollPercent}
          aria-label="Scroll taskbar"
        >
          <div
            className="taskbar-scrollbar-thumb"
            style={{ width: `${scroll.thumbW}px`, transform: `translateX(${scroll.thumbX}px)` }}
          />
        </div>
      )}

      {/* Hamburger popover (mobile only) */}
      {hamburgerOpen && (
        <div className="taskbar-popover" role="menu">
          {hamburgerItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={item.onClick}
              className={`taskbar-popover-item${item.isActive ? ' active' : ''}${item.danger ? ' danger' : ''}`}
            >
              <item.Icon className="w-[18px] h-[18px] shrink-0" />
              <span>{item.label}</span>
              {item.badge && <span className="taskbar-badge">{item.badge}</span>}
            </button>
          ))}
        </div>
      )}

      </div>
    </>
  );
}