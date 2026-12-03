import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  FolderOpen,
  Question,
  SignOut,
  Moon,
  Plus,
  MagnifyingGlass,
  Sun,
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
  pinEnabled,
  isHidden
}) {
  const { isDark, toggleTheme } = useTheme();
  const pillRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [scroll, setScroll] = useState({ show: false, trackW: 0, thumbW: 0, thumbX: 0 });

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

  return (
    <>
      <div className="taskbar-base">
        <BrandLogo className="h-7 w-auto" />
      </div>
      <div className="taskbar">

      <div className="taskbar-pill" id="taskbar-pill" ref={pillRef} onScroll={measure}>
        {show('search') && (
          <Item
            icon={MagnifyingGlass}
            label="Search"
            dataTour="taskbar-search"
            onClick={() => {
              onOpenPalette?.();
            }}
          />
        )}
        {show('newCollection') && (
          <Item
            icon={Plus}
            label="New collection"
            dataTour="taskbar-new-collection"
            onClick={() => {
              onNewCollection?.();
            }}
          />
        )}
        {show('spaces') && (
          <Item
            icon={FolderOpen}
            label="Spaces"
            dataTour="taskbar-spaces"
            isActive={active === 'spaces'}
            onClick={() => setActive('spaces')}
          />
        )}
        {show('tour') && (
          <Item
            icon={Question}
            label="Quick tour"
            dataTour="taskbar-tour"
            onClick={() => {
              onStartTour?.();
            }}
          />
        )}
        {show('theme') && (
          <Item
            icon={isDark ? Sun : Moon}
            label={isDark ? 'Light mode' : 'Dark mode'}
            dataTour="taskbar-theme"
            onClick={toggleTheme}
          />
        )}

        <span className="taskbar-divider" aria-hidden="true" />

        {nav.map(([id, label, Icon]) => (
          <Item
            key={id}
            icon={Icon}
            label={label}
            dataTour={`nav-${id}`}
            isActive={active === id}
            badge={counts?.[id]}
            onClick={() => selectNav(id)}
          />
        ))}

        <span className="taskbar-divider" aria-hidden="true" />

        {onLogout && (
          <Item
            icon={SignOut}
            label={pinEnabled ? 'Lock & Log out' : 'Log out'}
            dataTour="taskbar-logout"
            danger
            onClick={() => {
              onLogout();
            }}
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
      </div>
    </>
  );
}