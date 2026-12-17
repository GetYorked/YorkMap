import React from 'react';

export type NavSection = 'map' | 'indoor' | 'dropoff' | 'events';

interface TopNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onPlanRoute: () => void;
  lightingMode: 'day' | 'dusk';
}

export const TopNav: React.FC<TopNavProps> = ({
  activeSection,
  onSelectSection,
  onPlanRoute,
  lightingMode,
}) => {
  const isDusk = lightingMode === 'dusk';

  const navItems: { id: NavSection; label: string }[] = [
    { id: 'map', label: 'Precinct Map' },
    { id: 'indoor', label: 'Indoor Floors' },
    { id: 'dropoff', label: 'Drop-off & Access' },
    { id: 'events', label: 'Events & QR' },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-30 h-14 px-5 md:px-7 flex items-center justify-between gap-8 border-b transition-colors duration-200 ${
        isDusk
          ? 'bg-slate-900/95 border-slate-800 text-slate-100'
          : 'bg-white/95 border-slate-200 text-slate-900'
      }`}
    >
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectSection('map')}
        className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E31837] rounded-sm"
      >
        Accolade Wayfinder
      </button>

      {/* Zone 2: 4 Single-line Text Navigation Links */}
      <nav
        aria-label="Primary Accolade navigation"
        className="hidden md:flex items-center gap-7 text-sm font-medium"
      >
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`relative py-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#E31837] rounded-sm ${
                active
                  ? isDusk
                    ? 'text-white font-semibold'
                    : 'text-slate-950 font-semibold'
                  : isDusk
                  ? 'text-slate-400 hover:text-slate-100'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 -bottom-[1px] h-0.5 bg-[#E31837]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action CTA */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onPlanRoute}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#E31837] hover:bg-[#C8122E] active:translate-y-[0.5px] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E31837]"
        >
          Directions
        </button>
      </div>
    </header>
  );
};
