import React, { useState, useEffect } from 'react';
import { MatchState, ShotCategory, StrokeType, ErrorDetail, Player } from '../types/tennis';
import { Flame, AlertOctagon, X, Check, Award, Users } from 'lucide-react';

interface DetailPointModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'winner' | 'error';
  initialTeam: 'team1' | 'team2';
  initialPlayerName?: string;
  match: MatchState;
  onConfirm: (
    winner: 'team1' | 'team2',
    category: ShotCategory,
    details: {
      stroke?: StrokeType;
      winnerPlayerName?: string;
      errorTeam?: 'team1' | 'team2';
      errorPlayerName?: string;
      errorStroke?: StrokeType;
      errorDetail?: ErrorDetail;
    }
  ) => void;
}

export const DetailPointModal: React.FC<DetailPointModalProps> = ({
  isOpen,
  onClose,
  mode,
  initialTeam,
  initialPlayerName,
  match,
  onConfirm,
}) => {
  // Selected player / team
  const [targetTeam, setTargetTeam] = useState<'team1' | 'team2'>(initialTeam);
  const [selectedPlayerName, setSelectedPlayerName] = useState<string>('');
  const [selectedStroke, setSelectedStroke] = useState<StrokeType>('forehand');
  const [selectedErrorStroke, setSelectedErrorStroke] = useState<StrokeType>('forehand');
  const [selectedErrorDetail, setSelectedErrorDetail] = useState<ErrorDetail>('net');

  const isDoubles = match.settings.type === 'doubles';

  // Helper to extract players list for a team
  const getTeamPlayers = (teamKey: 'team1' | 'team2'): Player[] => {
    const team = match[teamKey];
    const extracted: Player[] = [];

    // 1. Check if team.players array has items with valid names
    if (team.players && team.players.length > 0) {
      team.players.forEach((p, idx) => {
        if (p && p.name && p.name.trim()) {
          extracted.push(p);
        }
      });
    }

    // 2. If empty or missing, try splitting team name if it contains delimiter
    if (extracted.length === 0) {
      const rawName = team.name || '';
      if (rawName.includes('/') || rawName.includes('&') || rawName.includes(',')) {
        const parts = rawName.split(/[/&,]/).map((s) => s.trim()).filter(Boolean);
        parts.forEach((part, idx) => {
          extracted.push({
            id: `${teamKey}_p${idx + 1}`,
            name: part,
            shortName: part.slice(0, 4),
          });
        });
      } else {
        extracted.push({
          id: `${teamKey}_p1`,
          name: rawName || (teamKey === 'team1' ? 'นักกีฬา 1' : 'นักกีฬา 2'),
          shortName: (rawName || (teamKey === 'team1' ? 'P1' : 'P2')).slice(0, 4),
        });
      }
    }

    // 3. If doubles and only 1 player found, add partner slot so all 4 exist
    if (isDoubles && extracted.length === 1) {
      extracted.push({
        id: `${teamKey}_p2`,
        name: teamKey === 'team1' ? 'คู่หูทีม 1' : 'คู่หูทีม 2',
        shortName: 'คู่หู',
      });
    }

    return extracted;
  };

  const team1Players = getTeamPlayers('team1');
  const team2Players = getTeamPlayers('team2');

  // Initialize selection when opened or when initialTeam/initialPlayerName changes
  useEffect(() => {
    if (isOpen) {
      setTargetTeam(initialTeam);
      const players = initialTeam === 'team1' ? team1Players : team2Players;
      if (initialPlayerName) {
        const matched = players.find((p) => p.name === initialPlayerName);
        if (matched) {
          setSelectedPlayerName(matched.name);
          return;
        }
      }
      if (players.length > 0) {
        setSelectedPlayerName(players[0].name);
      }
    }
  }, [isOpen, initialTeam, initialPlayerName]);

  if (!isOpen) return null;

  // Determine winner team:
  // If mode === 'winner', targetTeam won the point.
  // If mode === 'error', targetTeam made the error, so opponent wins the point!
  const winnerTeam = mode === 'winner' ? targetTeam : targetTeam === 'team1' ? 'team2' : 'team1';

  const effectivePlayerName =
    selectedPlayerName ||
    (targetTeam === 'team1' ? team1Players[0]?.name : team2Players[0]?.name) ||
    match[targetTeam].name;

  const handleSelectPlayer = (team: 'team1' | 'team2', playerName: string) => {
    setTargetTeam(team);
    setSelectedPlayerName(playerName);
  };

  const handleSave = () => {
    if (mode === 'winner') {
      onConfirm(winnerTeam, 'winner', {
        stroke: selectedStroke,
        winnerPlayerName: effectivePlayerName,
      });
    } else {
      onConfirm(winnerTeam, 'unforced_error', {
        errorTeam: targetTeam,
        errorPlayerName: effectivePlayerName,
        errorStroke: selectedErrorStroke,
        errorDetail: selectedErrorDetail,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-1.5 sm:p-3">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl p-2.5 sm:p-4 text-slate-100 flex flex-col gap-2 sm:gap-3 animate-in fade-in zoom-in-95 duration-150 max-h-[96dvh] overflow-hidden">
        {/* Compact Header */}
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-xs sm:text-sm shadow shrink-0 ${
                mode === 'winner'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
              }`}
            >
              {mode === 'winner' ? <Flame className="w-4 h-4" /> : <AlertOctagon className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 truncate">
                <span className="truncate">
                  {mode === 'winner' ? 'ระบุรายละเอียดลูกวินเนอร์' : 'ระบุรายละเอียดคนตีเสีย'}
                </span>
                <span
                  className={`text-[9.5px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                    mode === 'winner'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : 'bg-rose-950 text-rose-300 border border-rose-700'
                  }`}
                >
                  {mode === 'winner' ? 'ได้แต้ม' : 'เสียแต้ม'}
                </span>
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-400 hidden sm:block">
                {mode === 'winner'
                  ? 'แตะเลือกคนที่ตีวินเนอร์และประเภทลูกได้ทันที'
                  : 'แตะเลือกคนที่ตีเสียและรายละเอียดความผิดพลาดได้ทันที'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
            title="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Landscape 2-Column Body (fits mobile landscape cleanly without scrolling) */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-3.5 pr-0.5">
          {/* LEFT COLUMN: PLAYER SELECTION */}
          <div className="min-[520px]:col-span-5 flex flex-col gap-1.5">
            <label className="text-[11px] sm:text-xs font-bold text-slate-200 flex items-center gap-1.5 shrink-0">
              <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {mode === 'winner' ? 'ใครเป็นคนตีวินเนอร์:' : 'ใครเป็นคนตีเสีย:'}
              </span>
            </label>

            <div className="grid grid-cols-2 gap-1.5 sm:gap-2 flex-1">
              {/* Column Team 1 */}
              <div
                className={`rounded-xl p-1.5 sm:p-2 border transition-all flex flex-col ${
                  targetTeam === 'team1'
                    ? 'bg-slate-900/90 border-emerald-500/70 shadow-md ring-1 ring-emerald-500/30'
                    : 'bg-slate-950/60 border-slate-800 opacity-90'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-emerald-400 mb-1.5 pb-1 border-b border-slate-800 gap-1">
                  <span className="truncate">{match.team1.name}</span>
                  {targetTeam === 'team1' && (
                    <span className="text-[8.5px] px-1 py-0.2 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-800/80 font-bold shrink-0">
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  {team1Players.map((player) => {
                    const isSelected = targetTeam === 'team1' && selectedPlayerName === player.name;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => handleSelectPlayer('team1', player.name)}
                        className={`w-full py-1.5 sm:py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition flex items-center justify-between border cursor-pointer ${
                          isSelected
                            ? mode === 'winner'
                              ? 'bg-emerald-600 border-emerald-300 text-white shadow-md ring-1 ring-emerald-400/60'
                              : 'bg-rose-600 border-rose-300 text-white shadow-md ring-1 ring-rose-400/60'
                            : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1 truncate">
                          <span className="text-[10px] shrink-0">👤</span>
                          <span className="truncate">{player.name}</span>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0 text-white font-black" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column Team 2 */}
              <div
                className={`rounded-xl p-1.5 sm:p-2 border transition-all flex flex-col ${
                  targetTeam === 'team2'
                    ? 'bg-slate-900/90 border-sky-500/70 shadow-md ring-1 ring-sky-500/30'
                    : 'bg-slate-950/60 border-slate-800 opacity-90'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-sky-400 mb-1.5 pb-1 border-b border-slate-800 gap-1">
                  <span className="truncate">{match.team2.name}</span>
                  {targetTeam === 'team2' && (
                    <span className="text-[8.5px] px-1 py-0.2 rounded bg-sky-950/90 text-sky-300 border border-sky-800/80 font-bold shrink-0">
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  {team2Players.map((player) => {
                    const isSelected = targetTeam === 'team2' && selectedPlayerName === player.name;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => handleSelectPlayer('team2', player.name)}
                        className={`w-full py-1.5 sm:py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition flex items-center justify-between border cursor-pointer ${
                          isSelected
                            ? mode === 'winner'
                              ? 'bg-sky-600 border-sky-300 text-white shadow-md ring-1 ring-sky-400/60'
                              : 'bg-rose-600 border-rose-300 text-white shadow-md ring-1 ring-rose-400/60'
                            : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1 truncate">
                          <span className="text-[10px] shrink-0">👤</span>
                          <span className="truncate">{player.name}</span>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0 text-white font-black" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: SHOT STROKE & ERROR DETAILS */}
          <div className="min-[520px]:col-span-7 flex flex-col justify-between gap-2">
            {/* MODE: WINNER STROKES */}
            {mode === 'winner' && (
              <div>
                <label className="text-[11px] sm:text-xs font-semibold text-emerald-300 block mb-1.5">
                  ตีลูกอะไรได้วินเนอร์:
                </label>
                <div className="grid grid-cols-2 min-[520px]:grid-cols-3 sm:grid-cols-4 gap-1.5 text-[11px] sm:text-xs">
                  {[
                    { id: 'forehand', label: '🎾 โฟร์แฮนด์' },
                    { id: 'backhand', label: '🎾 แบ็คแฮนด์' },
                    { id: 'smash', label: '💥 สแมช / ตบ' },
                    { id: 'volley', label: '⚡ วอลเลย์' },
                    { id: 'drive_volley', label: '🚀 ไดรฟ์วอลเลย์' },
                    { id: 'drop_shot', label: '🪶 ดรอปช็อต' },
                    { id: 'return_winner', label: '🎯 รีเทิร์น' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedStroke(item.id as StrokeType)}
                      className={`py-2 px-1.5 rounded-lg border font-semibold transition text-center cursor-pointer ${
                        selectedStroke === item.id
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow font-bold'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MODE: ERROR STROKES & ERROR DETAIL */}
            {mode === 'error' && (
              <div className="space-y-2">
                {/* What stroke was missed */}
                <div>
                  <label className="text-[11px] sm:text-xs font-semibold text-rose-300 block mb-1">
                    ตีลูกอะไรเสีย:
                  </label>
                  <div className="grid grid-cols-4 gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs">
                    {[
                      { id: 'forehand', label: 'โฟร์แฮนด์' },
                      { id: 'backhand', label: 'แบ็คแฮนด์' },
                      { id: 'smash', label: '💥 สแมช' },
                      { id: 'volley', label: '⚡ วอลเลย์' },
                      { id: 'drive_volley', label: '🚀 ไดรฟ์ฯ' },
                      { id: 'drop_shot', label: '🪶 หยอด' },
                      { id: 'lob', label: '🎈 ลูกโด่ง' },
                      { id: 'return_winner', label: '🎯 รับเสิร์ฟ' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedErrorStroke(item.id as StrokeType)}
                        className={`py-1.5 sm:py-2 px-1 rounded-lg border font-semibold transition text-center cursor-pointer truncate ${
                          selectedErrorStroke === item.id
                            ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow font-bold'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* How did it fail: Net / Wide / Long / Frame */}
                <div>
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-300 block mb-1">
                    ลักษณะที่ตีเสีย:
                  </label>
                  <div className="grid grid-cols-4 gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs">
                    {[
                      { id: 'net', label: 'ติดเน็ต' },
                      { id: 'wide', label: 'ออกข้าง' },
                      { id: 'long', label: 'ออกหลัง' },
                      { id: 'frame', label: '🪵 ขอบไม้' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedErrorDetail(item.id as ErrorDetail)}
                        className={`py-1.5 sm:py-2 px-1 rounded-lg border font-semibold transition text-center cursor-pointer truncate ${
                          selectedErrorDetail === item.id
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow font-bold'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Action Button */}
        <div className="pt-1.5 border-t border-slate-800/80 shrink-0">
          <button
            onClick={handleSave}
            className={`w-full py-2 sm:py-2.5 px-3 rounded-xl font-bold text-white text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer ${
              mode === 'winner'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'
                : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {mode === 'winner'
                ? `บันทึกวินเนอร์ของ "${effectivePlayerName}" (แต้มให้ ${match[winnerTeam].name})`
                : `บันทึกตีเสียของ "${effectivePlayerName}"`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
