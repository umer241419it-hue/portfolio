"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import ProjectCard from './project-card';

const DESKTOP_HEADER_HEIGHT = 56; // 56px (--stack-header-h on lg+)
const MOBILE_HEADER_HEIGHT = 44;  // 44px (--stack-header-h on <lg)

export default function ProjectsClient({ projects = [] }) {
  const [navHeight, setNavHeight] = useState(76);
  const [isDesktop, setIsDesktop] = useState(true);
  const [collapsedMap, setCollapsedMap] = useState({});
  const containerRef = useRef(null);
  const maxEndYRef = useRef(0);

  // 1. Measure real navbar height, desktop breakpoint, and max stack bottom dynamically
  useEffect(() => {
    const measureLayout = () => {
      const desktop = window.innerWidth >= 1024;
      setIsDesktop(desktop);

      let currentNavH = 76;
      const nav = document.querySelector('nav');
      if (nav) {
        const rect = nav.getBoundingClientRect();
        const height = Math.round(rect.height);
        if (height > 0) {
          currentNavH = height;
          setNavHeight(height);
        }
      }

      const hdrH = desktop ? DESKTOP_HEADER_HEIGHT : MOBILE_HEADER_HEIGHT;
      const base = desktop ? currentNavH + 16 : 16;
      let maxEndY = 0;
      for (let i = 0; i < projects.length; i++) {
        const cardEl = document.getElementById(`project-card-${i}`);
        if (cardEl) {
          const stickyY = base + i * hdrH;
          const cardH = cardEl.getBoundingClientRect().height;
          maxEndY = Math.max(maxEndY, stickyY + cardH);
        }
      }
      maxEndYRef.current = maxEndY;
    };

    measureLayout();
    const raf = window.requestAnimationFrame(measureLayout);
    window.addEventListener('resize', measureLayout);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureLayout);
    };
  }, [projects.length]);

  const headerHeight = isDesktop ? DESKTOP_HEADER_HEIGHT : MOBILE_HEADER_HEIGHT;
  const baseTop = isDesktop ? navHeight + 16 : 16;

  // 2. Keep all cards exiting in lockstep and detect which cards are collapsed behind subsequent cards
  const updateScrollState = useCallback(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      if (containerRef.current) {
        containerRef.current.style.setProperty('--stack-shift', '0px');
      }
      setCollapsedMap({});
      return;
    }

    let shift = 0;
    if (containerRef.current && maxEndYRef.current > 0) {
      const containerBottom = containerRef.current.getBoundingClientRect().bottom;
      if (containerBottom < maxEndYRef.current + 2) {
        shift = maxEndYRef.current + 2 - containerBottom;
      }
      containerRef.current.style.setProperty('--stack-shift', `${shift}px`);
    }

    const nextCollapsed = {};
    for (let i = 0; i < projects.length - 1; i++) {
      const nextCardEl = document.getElementById(`project-card-${i + 1}`);
      if (nextCardEl) {
        const nextRect = nextCardEl.getBoundingClientRect();
        const nextStickyTop = baseTop + (i + 1) * headerHeight - shift;
        nextCollapsed[i] = nextRect.top <= nextStickyTop + 4;
      }
    }
    setCollapsedMap((prev) => {
      for (let i = 0; i < projects.length - 1; i++) {
        if (Boolean(prev[i]) !== Boolean(nextCollapsed[i])) {
          return nextCollapsed;
        }
      }
      return prev;
    });
  }, [projects.length, baseTop, headerHeight]);

  useEffect(() => {
    updateScrollState();

    const onScroll = () => {
      updateScrollState();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [updateScrollState]);

  return (
    <div
      ref={containerRef}
      className="w-full mx-auto flex flex-col gap-6 sm:gap-8 lg:gap-10"
      style={{
        '--nav-h': `${navHeight}px`,
      }}
    >
      {projects.map((project, index) => {
        const stickyTop = baseTop + index * headerHeight;
        const isCollapsed = Boolean(collapsedMap[index]);

        return (
          <React.Fragment key={project.id}>
            <div
              id={`project-anchor-${index}`}
              style={{ scrollMarginTop: `${stickyTop}px` }}
              className="w-full h-0 pointer-events-none opacity-0 select-none"
              aria-hidden="true"
            />
            <ProjectCard
              project={project}
              index={index}
              total={projects.length}
              stickyTop={stickyTop}
              isCollapsed={isCollapsed}
              headerHeight={headerHeight}
            />
          </React.Fragment>
        );
      })}

      {/* In-flow bottom spacer so all 5 tabs remain fully stacked and accessible */}
      <div
        className="block w-full h-[55vh] lg:h-[95vh] pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}
