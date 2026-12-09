"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, ChevronLeft, ChevronRight, ChevronDown, X } from "lucide-react";

interface CustomDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  maxDate?: string;
  minDate?: string;
  placeholder?: string;
  label?: string;
  error?: boolean;
  className?: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseIsoDate(iso?: string): { year: number; month: number; day: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { year: y, month: m - 1, day: d };
}

function formatDisplayDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  return `${pad2(parsed.day)} ${SHORT_MONTHS[parsed.month]} ${parsed.year}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

type PickerView = "day" | "month" | "year";

/** Custom branded calendar date picker rendered via portal to avoid modal clipping. */
export default function CustomDatePicker({
  value,
  onChange,
  maxDate,
  minDate = "1940-01-01",
  placeholder = "Select date",
  label = "Select Date",
  error = false,
  className = "",
}: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<PickerView>("day");
  const activeYearRef = useRef<HTMLButtonElement | null>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const minParsed = useMemo(() => parseIsoDate(minDate) ?? { year: 1940, month: 0, day: 1 }, [minDate]);
  const maxParsed = useMemo(() => parseIsoDate(maxDate), [maxDate]);

  const initialFocus = useMemo(() => {
    return (
      parseIsoDate(value) ??
      maxParsed ??
      parseIsoDate(todayIso) ?? { year: 2000, month: 0, day: 1 }
    );
  }, [value, maxParsed, todayIso]);

  const [viewYear, setViewYear] = useState(initialFocus.year);
  const [viewMonth, setViewMonth] = useState(initialFocus.month);

  const openPicker = () => {
    const focus =
      parseIsoDate(value) ??
      parseIsoDate(maxDate) ??
      parseIsoDate(getTodayIso()) ?? { year: 2000, month: 0, day: 1 };
    setViewYear(focus.year);
    setViewMonth(focus.month);
    setView("day");
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && view === "year") {
      activeYearRef.current?.scrollIntoView({ block: "center" });
    }
  }, [isOpen, view]);

  const minYear = minParsed.year;
  const maxYear = maxParsed ? maxParsed.year : new Date().getFullYear() + 10;

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  const isDateDisabled = (iso: string): boolean => {
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
  };

  const isMonthDisabled = (year: number, monthIndex: number): boolean => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstIso = toIsoDate(year, monthIndex, 1);
    const lastIso = toIsoDate(year, monthIndex, daysInMonth);
    if (minDate && lastIso < minDate) return true;
    if (maxDate && firstIso > maxDate) return true;
    return false;
  };

  const canGoPrevMonth = !isMonthDisabled(
    viewMonth === 0 ? viewYear - 1 : viewYear,
    viewMonth === 0 ? 11 : viewMonth - 1
  );

  const canGoNextMonth = !isMonthDisabled(
    viewMonth === 11 ? viewYear + 1 : viewYear,
    viewMonth === 11 ? 0 : viewMonth + 1
  );

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
    const daysInPrevMonth = new Date(prevMonthYear, prevMonthIdx + 1, 0).getDate();

    const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({
        iso: toIsoDate(prevMonthYear, prevMonthIdx, d),
        day: d,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inCurrentMonth: true,
      });
    }

    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      cells.push({
        iso: toIsoDate(nextMonthYear, nextMonthIdx, d),
        day: d,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handleSelectDay = (iso: string) => {
    if (isDateDisabled(iso)) return;
    onChange(iso);
    setIsOpen(false);
  };

  const handleSelectMonth = (monthIndex: number) => {
    if (isMonthDisabled(viewYear, monthIndex)) return;
    setViewMonth(monthIndex);
    setView("day");
  };

  const handleSelectYear = (year: number) => {
    let nextMonth = viewMonth;
    if (isMonthDisabled(year, nextMonth)) {
      const validMonth = SHORT_MONTHS.findIndex((_, idx) => !isMonthDisabled(year, idx));
      if (validMonth !== -1) nextMonth = validMonth;
    }
    setViewYear(year);
    setViewMonth(nextMonth);
    setView("day");
  };

  const canSelectToday = !isDateDisabled(todayIso);

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-gray-900/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="relative w-full max-w-[340px] bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-brand-600 px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-brand-100">
                  {label}
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close calendar"
                  className="p-1 -mr-1 rounded-lg text-brand-100 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-1 text-lg font-bold tracking-tight">
                {value ? formatDisplayDate(value) : `${SHORT_MONTHS[viewMonth]} ${viewYear}`}
              </div>
            </div>

            {/* Month / Year Controls */}
            <div className="px-4 pt-3.5 pb-2 flex items-center justify-between border-b border-gray-100">
              <button
                type="button"
                onClick={handlePrevMonth}
                disabled={!canGoPrevMonth || view !== "day"}
                aria-label="Previous month"
                className="p-1.5 rounded-xl text-gray-600 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setView((v) => (v === "month" ? "day" : "month"))}
                  className={`px-2.5 py-1 rounded-lg text-sm font-semibold flex items-center gap-1 transition-colors ${
                    view === "month"
                      ? "bg-brand-600 text-white"
                      : "text-gray-800 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  {MONTH_NAMES[viewMonth]}
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                </button>

                <button
                  type="button"
                  onClick={() => setView((v) => (v === "year" ? "day" : "year"))}
                  className={`px-2.5 py-1 rounded-lg text-sm font-semibold flex items-center gap-1 transition-colors ${
                    view === "year"
                      ? "bg-brand-600 text-white"
                      : "text-gray-800 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  {viewYear}
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                disabled={!canGoNextMonth || view !== "day"}
                aria-label="Next month"
                className="p-1.5 rounded-xl text-gray-600 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4">
              {view === "day" && (
                <>
                  <div className="grid grid-cols-7 mb-1.5">
                    {WEEKDAYS.map((day) => (
                      <div
                        key={day}
                        className="text-center text-[11px] font-semibold text-gray-400 py-1"
                      >
                        {day}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((cell) => {
                      const disabled = isDateDisabled(cell.iso);
                      const isSelected = value === cell.iso;
                      const isToday = todayIso === cell.iso;

                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleSelectDay(cell.iso)}
                          className={`h-9 w-full rounded-xl text-xs font-medium transition-all flex items-center justify-center ${
                            isSelected
                              ? "bg-brand-600 text-white font-semibold shadow-sm"
                              : disabled
                              ? "text-gray-300 cursor-not-allowed"
                              : !cell.inCurrentMonth
                              ? "text-gray-400 hover:bg-brand-50 hover:text-brand-700"
                              : isToday
                              ? "ring-1 ring-brand-500 text-brand-700 font-semibold hover:bg-brand-50"
                              : "text-gray-700 hover:bg-brand-50 hover:text-brand-700"
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {view === "month" && (
                <div className="grid grid-cols-3 gap-2 py-1">
                  {SHORT_MONTHS.map((m, idx) => {
                    const disabled = isMonthDisabled(viewYear, idx);
                    const isActive = viewMonth === idx;
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectMonth(idx)}
                        className={`py-2.5 rounded-xl text-sm font-medium transition-all ${
                          isActive
                            ? "bg-brand-600 text-white font-semibold shadow-sm"
                            : disabled
                            ? "text-gray-300 cursor-not-allowed"
                            : "text-gray-700 hover:bg-brand-50 hover:text-brand-700"
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              )}

              {view === "year" && (
                <div className="grid grid-cols-4 gap-1.5 max-h-[228px] overflow-y-auto pr-1">
                  {years.map((y) => {
                    const isActive = viewYear === y;
                    return (
                      <button
                        key={y}
                        ref={isActive ? activeYearRef : null}
                        type="button"
                        onClick={() => handleSelectYear(y)}
                        className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                          isActive
                            ? "bg-brand-600 text-white shadow-sm"
                            : "text-gray-700 hover:bg-brand-50 hover:text-brand-700"
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                disabled={!value}
                onClick={() => {
                  onChange("");
                  setIsOpen(false);
                }}
                className="text-xs font-semibold text-gray-500 hover:text-red-600 disabled:opacity-40 disabled:pointer-events-none px-2 py-1 rounded-lg transition-colors"
              >
                Clear
              </button>

              <div className="flex items-center gap-2">
                {canSelectToday && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange(todayIso);
                      setIsOpen(false);
                    }}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:bg-brand-50 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        className={`w-full px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all text-sm flex items-center justify-between bg-white text-left ${
          error
            ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
            : isOpen
            ? "border-brand-500 ring-2 ring-brand-500/20"
            : "border-gray-200 hover:border-gray-300 focus:ring-brand-500/20 focus:border-brand-500"
        } ${className}`}
      >
        <span className={value ? "text-gray-900 font-medium" : "text-gray-400"}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <Calendar className="w-4 h-4 text-brand-600 shrink-0" />
      </button>

      {typeof document !== "undefined" ? createPortal(modalContent, document.body) : null}
    </>
  );
}
