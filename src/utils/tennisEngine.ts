import {
  AdRule,
  DoublesRotation,
  ErrorDetail,
  GameScore,
  MatchFormat,
  MatchSettings,
  MatchState,
  MatchStateSnapshot,
  PointRecord,
  SetScore,
  ShotCategory,
  StandardPoint,
  StrokeType,
  TeamStats,
} from '../types/tennis';

export function createInitialGameScore(
  isTiebreak = false,
  pointsToWin = 7,
  tiebreakInitialServerTeam?: 'team1' | 'team2',
  tiebreakInitialServerPlayerIndex?: number
): GameScore {
  return {
    team1Points: 0,
    team2Points: 0,
    team1Display: isTiebreak ? '0' : '0',
    team2Display: isTiebreak ? '0' : '0',
    isDeuce: false,
    isTiebreak,
    tiebreakPointsToWin: pointsToWin,
    tiebreakInitialServerTeam,
    tiebreakInitialServerPlayerIndex,
  };
}

/**
 * Initialize or re-index doubles serving rotation
 */
export function initDoublesRotation(
  team1Players: Array<{ id: string; name: string }>,
  team2Players: Array<{ id: string; name: string }>,
  firstServerTeam: 'team1' | 'team2' = 'team1',
  t1FirstServerId?: string,
  t2FirstServerId?: string
): DoublesRotation {
  const p1 = team1Players[0]?.id || 'p1_1';
  const p2 = team1Players[1]?.id || 'p1_2';
  const p3 = team2Players[0]?.id || 'p2_1';
  const p4 = team2Players[1]?.id || 'p2_2';

  const t1First = t1FirstServerId === p2 ? p2 : p1;
  const t1Second = t1First === p1 ? p2 : p1;

  const t2First = t2FirstServerId === p4 ? p4 : p3;
  const t2Second = t2First === p3 ? p4 : p3;

  // 4-player rotation order:
  // If team1 serves first: [t1First, t2First, t1Second, t2Second]
  // If team2 serves first: [t2First, t1First, t2Second, t1Second]
  const serviceOrder =
    firstServerTeam === 'team1'
      ? [t1First, t2First, t1Second, t2Second]
      : [t2First, t1First, t2Second, t1Second];

  return {
    serviceOrder,
    nextServerIndex: 0,
    receivingPositions: {
      team1Deuce: t1First,
      team1Ad: t1Second,
      team2Deuce: t2First,
      team2Ad: t2Second,
    },
  };
}

export function createInitialMatch(
  settings: MatchSettings,
  team1Name = 'ผู้เล่น 1',
  team2Name = 'ผู้เล่น 2',
  team1DoublesPartner?: string,
  team2DoublesPartner?: string,
  customTeam1Name?: string,
  customTeam2Name?: string
): MatchState {
  const isDoubles = settings.type === 'doubles';

  const setsCount = settings.format === '5sets' ? 5 : settings.format === '3sets' ? 3 : 1;
  const initialSets: SetScore[] = Array.from({ length: setsCount }, () => ({
    team1Games: 0,
    team2Games: 0,
  }));

  const t1Players = isDoubles
    ? [
        { id: 'p1_1', name: team1Name, shortName: team1Name.slice(0, 3).toUpperCase() },
        { id: 'p1_2', name: team1DoublesPartner || 'คู่หู 1', shortName: (team1DoublesPartner || 'คู่หู 1').slice(0, 3).toUpperCase() },
      ]
    : [{ id: 'p1_1', name: team1Name, shortName: team1Name.slice(0, 4).toUpperCase() }];

  const t2Players = isDoubles
    ? [
        { id: 'p2_1', name: team2Name, shortName: team2Name.slice(0, 3).toUpperCase() },
        { id: 'p2_2', name: team2DoublesPartner || 'คู่หู 2', shortName: (team2DoublesPartner || 'คู่หู 2').slice(0, 3).toUpperCase() },
      ]
    : [{ id: 'p2_1', name: team2Name, shortName: team2Name.slice(0, 4).toUpperCase() }];

  const resolvedTeam1Name =
    customTeam1Name !== undefined ? customTeam1Name.trim() || 'ทีม 1' : team1Name;
  const resolvedTeam2Name =
    customTeam2Name !== undefined ? customTeam2Name.trim() || 'ทีม 2' : team2Name;

  const doublesRotation = isDoubles
    ? initDoublesRotation(t1Players, t2Players, 'team1')
    : undefined;

  return {
    id: `match_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isFinished: false,
    settings,
    team1: {
      id: 'team1',
      name: resolvedTeam1Name,
      players: t1Players,
    },
    team2: {
      id: 'team2',
      name: resolvedTeam2Name,
      players: t2Players,
    },
    currentSetIndex: 0,
    sets: initialSets,
    currentGame: createInitialGameScore(),
    currentServerTeam: 'team1',
    currentServerPlayerIndex: 0,
    team1ServerPlayerIndex: 0,
    team2ServerPlayerIndex: 0,
    currentReceiverPlayerIndex: 0,
    doublesRotation,
    isFirstServeFault: false,
    pointsHistory: [],
    redoStack: [],
    schemaVersion: 2,
    activeRecordingMode: 'detailed',
  };
}

export function isDecidingPointState(currentGame: GameScore, adRule: AdRule): boolean {
  if (currentGame.isTiebreak) return false;
  if (adRule === 'no-ad') {
    return currentGame.team1Points === 3 && currentGame.team2Points === 3;
  }
  if (adRule === '2-deuce') {
    return currentGame.team1Points === 4 && currentGame.team2Points === 4;
  }
  if (adRule === '3-deuce') {
    return currentGame.team1Points === 5 && currentGame.team2Points === 5;
  }
  return false;
}

/**
 * Determine display score for standard tennis game
 */
export function formatStandardGameScore(
  t1Pts: number,
  t2Pts: number,
  adRule: AdRule
): { team1: StandardPoint; team2: StandardPoint; isDeuce: boolean; deuceCount: number } {
  if (t1Pts >= 3 && t2Pts >= 3) {
    const deuceCount = t1Pts === t2Pts ? t1Pts - 2 : Math.min(t1Pts, t2Pts) - 2;
    if (t1Pts === t2Pts) {
      return { team1: '40', team2: '40', isDeuce: true, deuceCount };
    }
    if (
      adRule === 'no-ad' ||
      (adRule === '2-deuce' && Math.min(t1Pts, t2Pts) >= 4) ||
      (adRule === '3-deuce' && Math.min(t1Pts, t2Pts) >= 5)
    ) {
      // Sudden death at deciding point, next point wins directly
      return { team1: '40', team2: '40', isDeuce: true, deuceCount };
    }
    if (t1Pts > t2Pts) {
      return { team1: 'AD', team2: '40', isDeuce: false, deuceCount };
    } else {
      return { team1: '40', team2: 'AD', isDeuce: false, deuceCount };
    }
  }

  const pointMap: StandardPoint[] = ['0', '15', '30', '40'];
  return {
    team1: pointMap[Math.min(t1Pts, 3)],
    team2: pointMap[Math.min(t2Pts, 3)],
    isDeuce: false,
    deuceCount: 0,
  };
}

/**
 * Determine if current point is on Deuce Court (Right) or Ad Court (Left)
 */
export function getCurrentServeCourt(currentGame: GameScore): 'deuce' | 'ad' {
  if (!currentGame.isTiebreak && currentGame.decidingServeCourt) {
    return currentGame.decidingServeCourt;
  }
  const totalPoints = currentGame.team1Points + currentGame.team2Points;
  // In standard game or tiebreak:
  // 0 pts = Deuce, 1 pt = Ad, 2 pts = Deuce, 3 pts = Ad...
  return totalPoints % 2 === 0 ? 'deuce' : 'ad';
}

/**
 * Calculate the active server and court for any tiebreak score
 * ตามกติกา ITF:
 * แต้ม 1 (คะแนนรวมก่อนเสิร์ฟ = 0): ผู้เริ่มเสิร์ฟ เสิร์ฟ 1 แต้มจากฝั่งขวา (Deuce)
 * แต้ม 2-3 (คะแนนรวม = 1, 2): อีกฝ่าย เสิร์ฟ 2 แต้ม (แต้มแรกเสิร์ฟจากฝั่งซ้าย Ad, แต้มสองเสิร์ฟจากฝั่งขวา Deuce)
 * แต้ม 4-5 (คะแนนรวม = 3, 4): ฝ่ายแรก เสิร์ฟ 2 แต้ม (Ad แล้ว Deuce)
 * ลำดับการเสิร์ฟหมุน 1-2-2-2...
 * สำหรับ Doubles: หมุนเวียนผู้เล่นครบ 4 คนตามลำดับ T1P1 -> T2P1 -> T1P2 -> T2P2 (หรือตามลำดับผู้เริ่มเสิร์ฟ)
 */
export function getTiebreakServerInfo(
  initialServerTeam: 'team1' | 'team2',
  initialServerPlayerIndex: number,
  tiebreakPointsSum: number,
  isDoubles: boolean,
  t1BasePlayerIndex = 0,
  t2BasePlayerIndex = 0
): {
  serverTeam: 'team1' | 'team2';
  serverPlayerIndex: number;
  court: 'deuce' | 'ad';
} {
  const otherTeam: 'team1' | 'team2' = initialServerTeam === 'team1' ? 'team2' : 'team1';
  const court: 'deuce' | 'ad' = tiebreakPointsSum % 2 === 0 ? 'deuce' : 'ad';
  const turnIndex = tiebreakPointsSum === 0 ? 0 : Math.floor((tiebreakPointsSum + 1) / 2);

  if (!isDoubles) {
    const isInitial = turnIndex % 2 === 0;
    return {
      serverTeam: isInitial ? initialServerTeam : otherTeam,
      serverPlayerIndex: 0,
      court,
    };
  }

  // Doubles 4-turn rotation cycle:
  // Turn 0: initialServerTeam, initial player
  // Turn 1: otherTeam, initial player of other team
  // Turn 2: initialServerTeam, partner (other player)
  // Turn 3: otherTeam, partner (other player)
  const turnInCycle = turnIndex % 4;
  const initialTeamInitialPlayer =
    initialServerPlayerIndex !== undefined
      ? initialServerPlayerIndex
      : initialServerTeam === 'team1'
      ? t1BasePlayerIndex
      : t2BasePlayerIndex;
  const otherTeamInitialPlayer =
    initialServerTeam === 'team1' ? t2BasePlayerIndex : t1BasePlayerIndex;

  let serverTeam: 'team1' | 'team2';
  let serverPlayerIndex: number;

  if (turnInCycle === 0) {
    serverTeam = initialServerTeam;
    serverPlayerIndex = initialTeamInitialPlayer;
  } else if (turnInCycle === 1) {
    serverTeam = otherTeam;
    serverPlayerIndex = otherTeamInitialPlayer;
  } else if (turnInCycle === 2) {
    serverTeam = initialServerTeam;
    serverPlayerIndex = (initialTeamInitialPlayer + 1) % 2;
  } else {
    serverTeam = otherTeam;
    serverPlayerIndex = (otherTeamInitialPlayer + 1) % 2;
  }

  return {
    serverTeam,
    serverPlayerIndex,
    court,
  };
}

/**
 * Check if the active server in a tiebreak should change
 */
export function getTiebreakServerTeam(
  initialServerTeam: 'team1' | 'team2',
  tiebreakPointsSum: number
): 'team1' | 'team2' {
  const turnIndex = tiebreakPointsSum === 0 ? 0 : Math.floor((tiebreakPointsSum + 1) / 2);
  const isInitial = turnIndex % 2 === 0;
  return isInitial ? initialServerTeam : initialServerTeam === 'team1' ? 'team2' : 'team1';
}

export const getTiebreakServer = getTiebreakServerInfo;

/**
 * Get current serving player info (team, index, id, name)
 */
export function getCurrentServer(state: MatchState): {
  team: 'team1' | 'team2';
  playerIndex: number;
  playerId: string;
  playerName: string;
} {
  const team = state.currentServerTeam;
  const playerIndex = state.currentServerPlayerIndex;
  const player = state[team].players[playerIndex] || state[team].players[0];
  return {
    team,
    playerIndex,
    playerId: player?.id || `${team}_p${playerIndex + 1}`,
    playerName: player?.name || state[team].name,
  };
}

/**
 * Get current receiving player info based on serve court (Deuce/Ad) and doubles receiving positions
 */
export function getCurrentReceiver(state: MatchState): {
  team: 'team1' | 'team2';
  playerIndex: number;
  playerId: string;
  playerName: string;
} {
  const receivingTeam = state.currentServerTeam === 'team1' ? 'team2' : 'team1';
  const serveCourt = getCurrentServeCourt(state.currentGame);

  if (state.settings.type !== 'doubles' || state[receivingTeam].players.length <= 1) {
    const player = state[receivingTeam].players[0];
    return {
      team: receivingTeam,
      playerIndex: 0,
      playerId: player?.id || `${receivingTeam}_p1`,
      playerName: player?.name || state[receivingTeam].name,
    };
  }

  // Deciding point custom receiver override (No-Ad 40-40 or 3-Deuce 3rd Deuce)
  if (!state.currentGame.isTiebreak && state.currentGame.decidingReceiverPlayerIndex !== undefined) {
    const chosenIdx = state.currentGame.decidingReceiverPlayerIndex;
    const player = state[receivingTeam].players[chosenIdx] || state[receivingTeam].players[0];
    return {
      team: receivingTeam,
      playerIndex: chosenIdx,
      playerId: player?.id || `${receivingTeam}_p${chosenIdx + 1}`,
      playerName: player?.name || state[receivingTeam].name,
    };
  }

  // Doubles receiver position from doublesRotation if configured
  const rotation = state.doublesRotation;
  if (rotation && rotation.receivingPositions) {
    const targetPlayerId =
      receivingTeam === 'team1'
        ? serveCourt === 'deuce'
          ? rotation.receivingPositions.team1Deuce
          : rotation.receivingPositions.team1Ad
        : serveCourt === 'deuce'
        ? rotation.receivingPositions.team2Deuce
        : rotation.receivingPositions.team2Ad;

    const foundIdx = state[receivingTeam].players.findIndex((p) => p.id === targetPlayerId);
    const playerIndex = foundIdx >= 0 ? foundIdx : serveCourt === 'deuce' ? 0 : 1;
    const player = state[receivingTeam].players[playerIndex] || state[receivingTeam].players[0];

    return {
      team: receivingTeam,
      playerIndex,
      playerId: player?.id || targetPlayerId,
      playerName: player?.name || state[receivingTeam].name,
    };
  }

  // Default doubles: 0 receives on Deuce court, 1 receives on Ad court
  const playerIndex = serveCourt === 'deuce' ? 0 : 1;
  const player = state[receivingTeam].players[playerIndex] || state[receivingTeam].players[0];
  return {
    team: receivingTeam,
    playerIndex,
    playerId: player?.id || `${receivingTeam}_p${playerIndex + 1}`,
    playerName: player?.name || state[receivingTeam].name,
  };
}

/**
 * Calculate next game score and determine if game was won
 */
export function getNextGameState(
  currentGame: GameScore,
  pointWinner: 'team1' | 'team2',
  adRule: AdRule
): {
  newGameScore: GameScore;
  gameWonBy: 'team1' | 'team2' | null;
} {
  let newT1GamePts = currentGame.team1Points;
  let newT2GamePts = currentGame.team2Points;

  if (pointWinner === 'team1') {
    newT1GamePts++;
  } else {
    newT2GamePts++;
  }

  let gameWonBy: 'team1' | 'team2' | null = null;
  let newGameScore: GameScore = { ...currentGame };

  if (currentGame.isTiebreak) {
    const minPts = currentGame.tiebreakPointsToWin;
    const diff = Math.abs(newT1GamePts - newT2GamePts);

    newGameScore = {
      ...currentGame,
      team1Points: newT1GamePts,
      team2Points: newT2GamePts,
      team1Display: String(newT1GamePts),
      team2Display: String(newT2GamePts),
    };

    if ((newT1GamePts >= minPts || newT2GamePts >= minPts) && diff >= 2) {
      gameWonBy = newT1GamePts > newT2GamePts ? 'team1' : 'team2';
    }
  } else {
    if (adRule === 'no-ad') {
      if (newT1GamePts >= 4 && newT1GamePts > newT2GamePts) {
        gameWonBy = 'team1';
      } else if (newT2GamePts >= 4 && newT2GamePts > newT1GamePts) {
        gameWonBy = 'team2';
      } else {
        const fmt = formatStandardGameScore(newT1GamePts, newT2GamePts, 'no-ad');
        newGameScore = {
          ...currentGame,
          team1Points: newT1GamePts,
          team2Points: newT2GamePts,
          team1Display: fmt.team1,
          team2Display: fmt.team2,
          isDeuce: fmt.isDeuce,
          deuceCount: fmt.deuceCount,
          decidingServeCourt: undefined,
          decidingReceiverPlayerIndex: undefined,
        };
      }
    } else if (adRule === '2-deuce') {
      if (
        (newT1GamePts >= 4 && newT1GamePts - newT2GamePts >= 2) ||
        (newT1GamePts >= 5 && newT1GamePts > newT2GamePts)
      ) {
        gameWonBy = 'team1';
      } else if (
        (newT2GamePts >= 4 && newT2GamePts - newT1GamePts >= 2) ||
        (newT2GamePts >= 5 && newT2GamePts > newT1GamePts)
      ) {
        gameWonBy = 'team2';
      } else {
        const fmt = formatStandardGameScore(newT1GamePts, newT2GamePts, '2-deuce');
        newGameScore = {
          ...currentGame,
          team1Points: newT1GamePts,
          team2Points: newT2GamePts,
          team1Display: fmt.team1,
          team2Display: fmt.team2,
          isDeuce: fmt.isDeuce,
          deuceCount: fmt.deuceCount,
          decidingServeCourt: undefined,
          decidingReceiverPlayerIndex: undefined,
        };
      }
    } else if (adRule === '3-deuce') {
      if (
        (newT1GamePts >= 4 && newT1GamePts - newT2GamePts >= 2) ||
        (newT1GamePts >= 6 && newT1GamePts > newT2GamePts)
      ) {
        gameWonBy = 'team1';
      } else if (
        (newT2GamePts >= 4 && newT2GamePts - newT1GamePts >= 2) ||
        (newT2GamePts >= 6 && newT2GamePts > newT1GamePts)
      ) {
        gameWonBy = 'team2';
      } else {
        const fmt = formatStandardGameScore(newT1GamePts, newT2GamePts, '3-deuce');
        newGameScore = {
          ...currentGame,
          team1Points: newT1GamePts,
          team2Points: newT2GamePts,
          team1Display: fmt.team1,
          team2Display: fmt.team2,
          isDeuce: fmt.isDeuce,
          deuceCount: fmt.deuceCount,
          decidingServeCourt: undefined,
          decidingReceiverPlayerIndex: undefined,
        };
      }
    } else {
      if (newT1GamePts >= 4 && newT1GamePts - newT2GamePts >= 2) {
        gameWonBy = 'team1';
      } else if (newT2GamePts >= 4 && newT2GamePts - newT1GamePts >= 2) {
        gameWonBy = 'team2';
      } else {
        const fmt = formatStandardGameScore(newT1GamePts, newT2GamePts, 'advantage');
        newGameScore = {
          ...currentGame,
          team1Points: newT1GamePts,
          team2Points: newT2GamePts,
          team1Display: fmt.team1,
          team2Display: fmt.team2,
          isDeuce: fmt.isDeuce,
          deuceCount: fmt.deuceCount,
          decidingServeCourt: undefined,
          decidingReceiverPlayerIndex: undefined,
        };
      }
    }
  }

  return { newGameScore, gameWonBy };
}

/**
 * Calculate next sets and determine if set or match was won
 */
export function getNextSetState(
  sets: SetScore[],
  currentSetIndex: number,
  gameWonBy: 'team1' | 'team2',
  isTiebreakGame: boolean,
  tiebreakT1Pts: number,
  tiebreakT2Pts: number,
  format: MatchFormat,
  finalSetTiebreak: 'standard' | 'super'
): {
  newSets: SetScore[];
  newCurrentSetIndex: number;
  setWonBy: 'team1' | 'team2' | null;
  isMatchFinished: boolean;
  matchWinner?: 'team1' | 'team2';
  isNextGameTiebreak: boolean;
  isNextGameSuperTiebreak: boolean;
} {
  const setsToWin = getSetsToWin(format);
  const gamesToWinSet = format === 'pro8' ? 8 : 6;
  const newSets = sets.map((s, idx) => (idx === currentSetIndex ? { ...s } : s));
  const currentSet = newSets[currentSetIndex];

  let setWonBy: 'team1' | 'team2' | null = null;
  let isNextGameTiebreak = false;
  let isNextGameSuperTiebreak = false;

  if (isTiebreakGame) {
    if (gameWonBy === 'team1') {
      currentSet.team1Games += 1;
      currentSet.team1TiebreakPoints = tiebreakT1Pts;
      currentSet.team2TiebreakPoints = tiebreakT2Pts;
      currentSet.winner = 'team1';
      setWonBy = 'team1';
    } else {
      currentSet.team2Games += 1;
      currentSet.team1TiebreakPoints = tiebreakT1Pts;
      currentSet.team2TiebreakPoints = tiebreakT2Pts;
      currentSet.winner = 'team2';
      setWonBy = 'team2';
    }
  } else {
    if (gameWonBy === 'team1') {
      currentSet.team1Games += 1;
    } else {
      currentSet.team2Games += 1;
    }

    const t1G = currentSet.team1Games;
    const t2G = currentSet.team2Games;
    const diffG = Math.abs(t1G - t2G);

    if ((t1G >= gamesToWinSet || t2G >= gamesToWinSet) && diffG >= 2) {
      currentSet.winner = t1G > t2G ? 'team1' : 'team2';
      setWonBy = currentSet.winner;
    } else if (t1G === gamesToWinSet && t2G === gamesToWinSet) {
      isNextGameTiebreak = true;
      isNextGameSuperTiebreak =
        finalSetTiebreak === 'super' &&
        currentSetIndex === (format === '3sets' ? 2 : 4);
    }
  }

  let newCurrentSetIndex = currentSetIndex;
  let isMatchFinished = false;
  let matchWinner: 'team1' | 'team2' | undefined;

  if (setWonBy) {
    const t1SetsWon = newSets.filter((s) => s.winner === 'team1').length;
    const t2SetsWon = newSets.filter((s) => s.winner === 'team2').length;

    if (t1SetsWon >= setsToWin) {
      isMatchFinished = true;
      matchWinner = 'team1';
    } else if (t2SetsWon >= setsToWin) {
      isMatchFinished = true;
      matchWinner = 'team2';
    } else {
      newCurrentSetIndex = currentSetIndex + 1;
      if (
        finalSetTiebreak === 'super' &&
        newCurrentSetIndex === (format === '3sets' ? 2 : 4)
      ) {
        isNextGameTiebreak = true;
        isNextGameSuperTiebreak = true;
      }
    }
  }

  return {
    newSets,
    newCurrentSetIndex,
    setWonBy,
    isMatchFinished,
    matchWinner,
    isNextGameTiebreak,
    isNextGameSuperTiebreak,
  };
}

/**
 * Evaluates points to win sets required
 */
export function getSetsToWin(format: MatchFormat): number {
  if (format === '5sets') return 3;
  if (format === '3sets') return 2;
  return 1;
}

/**
 * Check if current game has reached a game point, break point, set point, or match point
 */
export interface PointContextResult {
  isBreakPoint: boolean;
  isGamePoint: boolean;
  isSetPoint: boolean;
  isMatchPoint: boolean;
  isDecidingPoint: boolean;
  potentialWinnerTeam?: 'team1' | 'team2';
  pointHolderName?: string;
  badgeLabel?: string;
  badgeType?: 'match' | 'set' | 'break' | 'deciding' | 'game';
}

/**
 * Check if current game has reached a game point, break point, set point, match point, or deciding point
 */
export function detectPointContext(state: MatchState): PointContextResult {
  const { currentGame, currentServerTeam, currentSetIndex, sets, settings, team1, team2 } = state;
  const currentSet = sets[currentSetIndex];
  const server = currentServerTeam;
  const receiver: 'team1' | 'team2' = server === 'team1' ? 'team2' : 'team1';

  const setsToWin = getSetsToWin(settings.format);
  const gamesNeeded = settings.format === 'pro8' ? 8 : 6;

  const checkSetMatchWin = (team: 'team1' | 'team2') => {
    const potT1G = currentSet.team1Games + (team === 'team1' ? 1 : 0);
    const potT2G = currentSet.team2Games + (team === 'team2' ? 1 : 0);
    let wouldWinSet = false;
    if (currentGame.isTiebreak) {
      wouldWinSet = true;
    } else if (team === 'team1') {
      if (potT1G >= gamesNeeded && potT1G - potT2G >= 2) wouldWinSet = true;
    } else {
      if (potT2G >= gamesNeeded && potT2G - potT1G >= 2) wouldWinSet = true;
    }

    let wouldWinMatch = false;
    if (wouldWinSet) {
      let t1SetsWon = sets.filter((s, idx) => idx < currentSetIndex && s.winner === 'team1').length;
      let t2SetsWon = sets.filter((s, idx) => idx < currentSetIndex && s.winner === 'team2').length;
      if (team === 'team1') t1SetsWon += 1;
      else t2SetsWon += 1;
      if (t1SetsWon >= setsToWin || t2SetsWon >= setsToWin) wouldWinMatch = true;
    }
    return { wouldWinSet, wouldWinMatch };
  };

  // Handle Deciding Point (No-Ad at 40-40 OR 3-Deuce at 3rd Deuce 5-5)
  const isDeciding = isDecidingPointState(currentGame, settings.adRule);
  if (isDeciding) {
    const receiverName = receiver === 'team1' ? team1.name : team2.name;
    const serverName = server === 'team1' ? team1.name : team2.name;
    const srvRes = checkSetMatchWin(server);
    const rcvRes = checkSetMatchWin(receiver);
    const isMatchPoint = srvRes.wouldWinMatch || rcvRes.wouldWinMatch;
    const isSetPoint = !isMatchPoint && (srvRes.wouldWinSet || rcvRes.wouldWinSet);
    const pointHolderName = rcvRes.wouldWinMatch || (!srvRes.wouldWinMatch && rcvRes.wouldWinSet)
      ? receiverName
      : srvRes.wouldWinMatch || srvRes.wouldWinSet
      ? serverName
      : receiverName;

    const ruleLabel =
      settings.adRule === '2-deuce'
        ? 'ดิวซ์ 2/2 (ลูกสุดท้าย!)'
        : settings.adRule === '3-deuce'
        ? 'ดิวซ์ 3/3 (ลูกสุดท้าย!)'
        : '40-40 (แต้มตัดสิน)';

    return {
      isBreakPoint: true,
      isGamePoint: true,
      isSetPoint,
      isMatchPoint,
      isDecidingPoint: true,
      potentialWinnerTeam: receiver,
      pointHolderName,
      badgeLabel: `🔥 DECIDING POINT ${ruleLabel}`,
      badgeType: 'deciding',
    };
  }

  let potentialWinner: 'team1' | 'team2' | undefined;

  if (currentGame.isTiebreak) {
    const minPts = currentGame.tiebreakPointsToWin;
    const diff = currentGame.team1Points - currentGame.team2Points;
    if (currentGame.team1Points >= minPts - 1 && diff >= 1) {
      potentialWinner = 'team1';
    } else if (currentGame.team2Points >= minPts - 1 && diff <= -1) {
      potentialWinner = 'team2';
    }
  } else {
    // Standard game with Ad or 3-Deuce before 3rd deuce
    if (currentGame.team1Points >= 3 && currentGame.team1Points - currentGame.team2Points >= 1) {
      potentialWinner = 'team1';
    } else if (currentGame.team2Points >= 3 && currentGame.team2Points - currentGame.team1Points >= 1) {
      potentialWinner = 'team2';
    }
  }

  if (!potentialWinner) {
    return {
      isBreakPoint: false,
      isGamePoint: false,
      isSetPoint: false,
      isMatchPoint: false,
      isDecidingPoint: false,
    };
  }

  const isBreakPoint = potentialWinner === receiver;
  const isGamePoint = potentialWinner === server;

  const { wouldWinSet, wouldWinMatch } = checkSetMatchWin(potentialWinner);

  const isMatchPoint = wouldWinMatch;
  const isSetPoint = wouldWinSet && !wouldWinMatch;
  const winnerName = potentialWinner === 'team1' ? team1.name : team2.name;

  let badgeLabel = '';
  let badgeType: 'match' | 'set' | 'break' | 'deciding' | 'game' = 'game';

  if (isMatchPoint) {
    badgeLabel = `🏆 MATCH POINT (แมตช์พอยต์) - ${winnerName}`;
    badgeType = 'match';
  } else if (isSetPoint) {
    badgeLabel = `🎯 SET POINT (เซ็ตพอยต์) - ${winnerName}`;
    badgeType = 'set';
  } else if (isBreakPoint) {
    badgeLabel = `⚡ BREAK POINT (เบรกพอยต์) - โอกาสเบรกของ ${winnerName}`;
    badgeType = 'break';
  } else if (isGamePoint) {
    badgeLabel = `🟢 GAME POINT (เกมพอยต์) - ${winnerName}`;
    badgeType = 'game';
  }

  return {
    isBreakPoint,
    isGamePoint,
    isSetPoint,
    isMatchPoint,
    isDecidingPoint: false,
    potentialWinnerTeam: potentialWinner,
    pointHolderName: winnerName,
    badgeLabel,
    badgeType,
  };
}

export interface RecordPointShotDetails {
  category: ShotCategory;
  stroke?: StrokeType;
  winnerPlayerId?: string;
  winnerPlayerName?: string;
  errorTeam?: 'team1' | 'team2';
  errorPlayerId?: string;
  errorPlayerName?: string;
  errorStroke?: StrokeType;
  errorDetail?: ErrorDetail;
  courtZone?: any;
  rallyLength?: number;
  recordingMode?: 'quick' | 'detailed';
}

/**
 * Score a point for team1 or team2
 */
export function recordPoint(
  state: MatchState,
  pointWinner: 'team1' | 'team2',
  shotDetails: RecordPointShotDetails
): MatchState {
  if (state.isFinished) return state;

  const currentSet = { ...state.sets[state.currentSetIndex] };
  const currentGame = { ...state.currentGame };
  const setsToWin = getSetsToWin(state.settings.format);
  const gamesToWinSet = state.settings.format === 'pro8' ? 8 : 6;

  // Lossless snapshot before point for 100% accurate Undo restoration
  const stateSnapshotBefore: MatchStateSnapshot = {
    currentSetIndex: state.currentSetIndex,
    sets: state.sets.map((s) => ({ ...s })),
    currentGame: { ...state.currentGame },
    currentServerTeam: state.currentServerTeam,
    currentServerPlayerIndex: state.currentServerPlayerIndex,
    team1ServerPlayerIndex: state.team1ServerPlayerIndex ?? 0,
    team2ServerPlayerIndex: state.team2ServerPlayerIndex ?? 0,
    currentReceiverPlayerIndex: state.currentReceiverPlayerIndex ?? 0,
    doublesRotation: state.doublesRotation
      ? JSON.parse(JSON.stringify(state.doublesRotation))
      : undefined,
    isFirstServeFault: state.isFirstServeFault,
    isFinished: state.isFinished,
    matchWinner: state.matchWinner,
    timestamp: Date.now(),
  };

  const pointContext = detectPointContext(state);
  const serveCourt = getCurrentServeCourt(currentGame);
  const servingInfo = getCurrentServer(state);
  const receivingInfo = getCurrentReceiver(state);

  // Snapshot before point for point history
  const scoreBefore = {
    sets: state.sets.map((s) => ({ ...s })),
    game: { team1: String(currentGame.team1Display), team2: String(currentGame.team2Display) },
  };

  let newT1GamePts = currentGame.team1Points;
  let newT2GamePts = currentGame.team2Points;

  if (pointWinner === 'team1') {
    newT1GamePts++;
  } else {
    newT2GamePts++;
  }

  let gameWonBy: 'team1' | 'team2' | null = null;
  let newGameScore: GameScore = { ...currentGame };

  // Server tracking for doubles & rotation
  let nextT1ServerPlayerIndex = state.team1ServerPlayerIndex ?? 0;
  let nextT2ServerPlayerIndex = state.team2ServerPlayerIndex ?? 0;
  let nextServerTeam = state.currentServerTeam;
  let nextServerPlayerIndex = state.currentServerPlayerIndex;
  let nextDoublesRotation = state.doublesRotation
    ? {
        ...state.doublesRotation,
        serviceOrder: [...state.doublesRotation.serviceOrder],
        receivingPositions: { ...state.doublesRotation.receivingPositions },
      }
    : undefined;

  if (currentGame.isTiebreak) {
    const minPts = currentGame.tiebreakPointsToWin;
    const diff = Math.abs(newT1GamePts - newT2GamePts);

    const tiebreakInitTeam = currentGame.tiebreakInitialServerTeam || state.currentServerTeam;
    const tiebreakInitPlayer =
      currentGame.tiebreakInitialServerPlayerIndex ?? state.currentServerPlayerIndex;

    newGameScore = {
      ...currentGame,
      team1Points: newT1GamePts,
      team2Points: newT2GamePts,
      team1Display: String(newT1GamePts),
      team2Display: String(newT2GamePts),
      tiebreakInitialServerTeam: tiebreakInitTeam,
      tiebreakInitialServerPlayerIndex: tiebreakInitPlayer,
    };

    if ((newT1GamePts >= minPts || newT2GamePts >= minPts) && diff >= 2) {
      gameWonBy = newT1GamePts > newT2GamePts ? 'team1' : 'team2';
    } else {
      // Still in Tiebreak: Automatically rotate server according to 1-2-2 ITF rules & doubles rotation!
      const totalPointsAfter = newT1GamePts + newT2GamePts;
      const isDoubles = state.settings.type === 'doubles';
      const tbServerInfo = getTiebreakServerInfo(
        tiebreakInitTeam,
        tiebreakInitPlayer,
        totalPointsAfter,
        isDoubles,
        state.team1ServerPlayerIndex ?? 0,
        state.team2ServerPlayerIndex ?? 0
      );
      nextServerTeam = tbServerInfo.serverTeam;
      nextServerPlayerIndex = tbServerInfo.serverPlayerIndex;
    }
  } else {
    // Standard game logic (use shared getNextGameState supporting advantage, 3-deuce, no-ad)
    const nextRes = getNextGameState(currentGame, pointWinner, state.settings.adRule);
    gameWonBy = nextRes.gameWonBy;
    newGameScore = nextRes.newGameScore;
  }

  // Update sets and games if game is won
  let newSets = state.sets.map((s, idx) => (idx === state.currentSetIndex ? { ...s } : s));
  let newCurrentSetIndex = state.currentSetIndex;
  let isMatchFinished = false;
  let matchWinner: 'team1' | 'team2' | undefined;

  if (gameWonBy) {
    if (currentGame.isTiebreak) {
      if (gameWonBy === 'team1') {
        currentSet.team1Games += 1;
        currentSet.team1TiebreakPoints = newT1GamePts;
        currentSet.team2TiebreakPoints = newT2GamePts;
        currentSet.winner = 'team1';
      } else {
        currentSet.team2Games += 1;
        currentSet.team1TiebreakPoints = newT1GamePts;
        currentSet.team2TiebreakPoints = newT2GamePts;
        currentSet.winner = 'team2';
      }

      // ITF Rule: The team/player who served first in tiebreak receives in the 1st game of next set!
      const tbInit = currentGame.tiebreakInitialServerTeam || state.currentServerTeam;
      nextServerTeam = tbInit === 'team1' ? 'team2' : 'team1';
      if (state.settings.type === 'doubles' && nextDoublesRotation) {
        nextServerPlayerIndex =
          nextServerTeam === 'team1' ? nextT1ServerPlayerIndex : nextT2ServerPlayerIndex;
      } else {
        nextServerPlayerIndex = 0;
      }
    } else {
      if (gameWonBy === 'team1') {
        currentSet.team1Games += 1;
      } else {
        currentSet.team2Games += 1;
      }

      // In Doubles: Rotate the serving player and advance the 4-player cycle
      if (state.settings.type === 'doubles') {
        if (state.currentServerTeam === 'team1') {
          nextT1ServerPlayerIndex = ((state.team1ServerPlayerIndex ?? 0) + 1) % 2;
        } else {
          nextT2ServerPlayerIndex = ((state.team2ServerPlayerIndex ?? 0) + 1) % 2;
        }

        if (nextDoublesRotation) {
          nextDoublesRotation.nextServerIndex =
            (nextDoublesRotation.nextServerIndex + 1) % 4;
          const nextPlayerId =
            nextDoublesRotation.serviceOrder[nextDoublesRotation.nextServerIndex];
          const isT1 = state.team1.players.some((p) => p.id === nextPlayerId);
          if (isT1) {
            nextServerTeam = 'team1';
            const foundIdx = state.team1.players.findIndex((p) => p.id === nextPlayerId);
            nextServerPlayerIndex = foundIdx >= 0 ? foundIdx : 0;
            nextT1ServerPlayerIndex = nextServerPlayerIndex;
          } else {
            nextServerTeam = 'team2';
            const foundIdx = state.team2.players.findIndex((p) => p.id === nextPlayerId);
            nextServerPlayerIndex = foundIdx >= 0 ? foundIdx : 0;
            nextT2ServerPlayerIndex = nextServerPlayerIndex;
          }
        } else {
          nextServerTeam = state.currentServerTeam === 'team1' ? 'team2' : 'team1';
          nextServerPlayerIndex =
            nextServerTeam === 'team1' ? nextT1ServerPlayerIndex : nextT2ServerPlayerIndex;
        }
      } else {
        // Singles: simple alternation
        nextServerTeam = state.currentServerTeam === 'team1' ? 'team2' : 'team1';
        nextServerPlayerIndex = 0;
      }

      // Check if set won
      const t1G = currentSet.team1Games;
      const t2G = currentSet.team2Games;
      const diffG = Math.abs(t1G - t2G);

      if ((t1G >= gamesToWinSet || t2G >= gamesToWinSet) && diffG >= 2) {
        currentSet.winner = t1G > t2G ? 'team1' : 'team2';
      } else if (t1G === gamesToWinSet && t2G === gamesToWinSet) {
        // Tie-break reached!
        const isSuperTiebreak =
          state.settings.finalSetTiebreak === 'super' &&
          newCurrentSetIndex === (state.settings.format === '3sets' ? 2 : 4);
        newGameScore = createInitialGameScore(
          true,
          isSuperTiebreak ? 10 : 7,
          nextServerTeam,
          nextServerPlayerIndex
        );
      } else {
        newGameScore = createInitialGameScore(false);
      }
    }

    newSets[state.currentSetIndex] = currentSet;

    // Check if set concluded
    if (currentSet.winner) {
      const team1SetsWon = newSets.filter((s) => s.winner === 'team1').length;
      const team2SetsWon = newSets.filter((s) => s.winner === 'team2').length;

      if (team1SetsWon >= setsToWin) {
        isMatchFinished = true;
        matchWinner = 'team1';
      } else if (team2SetsWon >= setsToWin) {
        isMatchFinished = true;
        matchWinner = 'team2';
      } else {
        // Move to next set
        newCurrentSetIndex = state.currentSetIndex + 1;
        const isNextSuper =
          state.settings.finalSetTiebreak === 'super' &&
          newCurrentSetIndex === (state.settings.format === '3sets' ? 2 : 4);

        newGameScore = createInitialGameScore(
          isNextSuper,
          isNextSuper ? 10 : 7,
          nextServerTeam,
          nextServerPlayerIndex
        );
      }
    } else if (!newGameScore.isTiebreak) {
      newGameScore = createInitialGameScore(false);
    }
  }

  // Resolve individual player IDs (only assign winner player on non-error points; errors track error player only)
  const isErrorOnlyPoint =
    shotDetails.category === 'unforced_error' || shotDetails.category === 'double_fault';
  let winnerPlayerId = isErrorOnlyPoint ? undefined : shotDetails.winnerPlayerId;
  let winnerPlayerName = isErrorOnlyPoint ? undefined : shotDetails.winnerPlayerName;
  if (!isErrorOnlyPoint) {
    if (!winnerPlayerId) {
      if (winnerPlayerName) {
        const matchP = state[pointWinner].players.find((p) => p.name === winnerPlayerName);
        winnerPlayerId = matchP?.id || state[pointWinner].players[0]?.id;
      } else {
        winnerPlayerId = state[pointWinner].players[0]?.id;
        winnerPlayerName = state[pointWinner].players[0]?.name;
      }
    } else if (!winnerPlayerName) {
      const matchP = state[pointWinner].players.find((p) => p.id === winnerPlayerId);
      winnerPlayerName = matchP?.name;
    }
  }

  let errorPlayerId = shotDetails.errorPlayerId;
  let errorPlayerName = shotDetails.errorPlayerName;
  if (shotDetails.errorTeam) {
    const errTeam = shotDetails.errorTeam;
    if (!errorPlayerId) {
      if (errorPlayerName) {
        const matchP = state[errTeam].players.find((p) => p.name === errorPlayerName);
        errorPlayerId = matchP?.id || state[errTeam].players[0]?.id;
      } else {
        errorPlayerId = state[errTeam].players[0]?.id;
        errorPlayerName = state[errTeam].players[0]?.name;
      }
    } else if (!errorPlayerName) {
      const matchP = state[errTeam].players.find((p) => p.id === errorPlayerId);
      errorPlayerName = matchP?.name;
    }
  }

  // Create point record with stateSnapshotBefore
  const pointRecord: PointRecord = {
    id: `pt_${Date.now()}_${state.pointsHistory.length + 1}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: Date.now(),
    setIndex: state.currentSetIndex,
    gameIndexInSet: currentSet.team1Games + currentSet.team2Games,
    pointNumberInMatch: state.pointsHistory.length + 1,
    servingTeam: state.currentServerTeam,
    servingPlayerId: servingInfo.playerId,
    receivingPlayerId: receivingInfo.playerId,
    serveCourt,
    isSecondServe: state.isFirstServeFault,
    winnerTeam: pointWinner,
    winnerPlayerId,
    winnerPlayerName,
    category: shotDetails.category,
    stroke: shotDetails.stroke,
    errorTeam: shotDetails.errorTeam,
    errorPlayerId,
    errorPlayerName,
    errorStroke: shotDetails.errorStroke,
    errorDetail: shotDetails.errorDetail,
    courtZone: shotDetails.courtZone,
    rallyLength: shotDetails.rallyLength || 1,
    recordingMode: shotDetails.recordingMode || state.activeRecordingMode || 'detailed',
    isBreakPoint: pointContext.isBreakPoint,
    isGamePoint: pointContext.isGamePoint,
    isSetPoint: pointContext.isSetPoint,
    isMatchPoint: pointContext.isMatchPoint,
    scoreBefore,
    scoreAfter: {
      sets: newSets.map((s) => ({ ...s })),
      game: { team1: String(newGameScore.team1Display), team2: String(newGameScore.team2Display) },
    },
    stateSnapshotBefore,
  };

  return {
    ...state,
    updatedAt: Date.now(),
    completedAt: isMatchFinished ? Date.now() : undefined,
    isFinished: isMatchFinished,
    matchWinner,
    currentSetIndex: newCurrentSetIndex,
    sets: newSets,
    currentGame: newGameScore,
    currentServerTeam: nextServerTeam,
    currentServerPlayerIndex: nextServerPlayerIndex,
    team1ServerPlayerIndex: nextT1ServerPlayerIndex,
    team2ServerPlayerIndex: nextT2ServerPlayerIndex,
    doublesRotation: nextDoublesRotation,
    isFirstServeFault: false, // Reset 1st serve fault on point finish
    pointsHistory: [...state.pointsHistory, pointRecord],
    redoStack: [], // Reset redo stack on new point
  };
}

/**
 * Undo last point with 100% exact state restoration using snapshots
 */
export function undoLastPoint(state: MatchState): MatchState {
  if (state.pointsHistory.length === 0) return state;

  const history = [...state.pointsHistory];
  const lastPoint = history.pop()!;

  // Current state snapshot before undo to store on redoStack
  const currentSnapshotForRedo: MatchStateSnapshot = {
    currentSetIndex: state.currentSetIndex,
    sets: state.sets.map((s) => ({ ...s })),
    currentGame: { ...state.currentGame },
    currentServerTeam: state.currentServerTeam,
    currentServerPlayerIndex: state.currentServerPlayerIndex,
    team1ServerPlayerIndex: state.team1ServerPlayerIndex ?? 0,
    team2ServerPlayerIndex: state.team2ServerPlayerIndex ?? 0,
    currentReceiverPlayerIndex: state.currentReceiverPlayerIndex ?? 0,
    doublesRotation: state.doublesRotation
      ? JSON.parse(JSON.stringify(state.doublesRotation))
      : undefined,
    isFirstServeFault: state.isFirstServeFault,
    isFinished: state.isFinished,
    matchWinner: state.matchWinner,
    timestamp: Date.now(),
    pointRecord: lastPoint,
  };

  const nextRedoStack = [...(state.redoStack || []), currentSnapshotForRedo];

  // If full lossless snapshot exists, restore directly from snapshot!
  if (lastPoint.stateSnapshotBefore) {
    const snap = lastPoint.stateSnapshotBefore;
    return {
      ...state,
      currentSetIndex: snap.currentSetIndex,
      sets: snap.sets.map((s) => ({ ...s })),
      currentGame: { ...snap.currentGame },
      currentServerTeam: snap.currentServerTeam,
      currentServerPlayerIndex: snap.currentServerPlayerIndex,
      team1ServerPlayerIndex: snap.team1ServerPlayerIndex,
      team2ServerPlayerIndex: snap.team2ServerPlayerIndex,
      currentReceiverPlayerIndex: snap.currentReceiverPlayerIndex,
      doublesRotation: snap.doublesRotation
        ? JSON.parse(JSON.stringify(snap.doublesRotation))
        : state.doublesRotation,
      isFirstServeFault: snap.isFirstServeFault,
      isFinished: snap.isFinished,
      matchWinner: snap.matchWinner,
      updatedAt: Date.now(),
      pointsHistory: history,
      redoStack: nextRedoStack,
    };
  }

  // Graceful fallback for legacy points without snapshot
  const restoredSets = lastPoint.scoreBefore.sets.map((s) => ({ ...s }));
  const restoredGame: GameScore = {
    ...state.currentGame,
    team1Display: lastPoint.scoreBefore.game.team1,
    team2Display: lastPoint.scoreBefore.game.team2,
    team1Points: parseScoreToPoints(lastPoint.scoreBefore.game.team1),
    team2Points: parseScoreToPoints(lastPoint.scoreBefore.game.team2),
  };

  return {
    ...state,
    updatedAt: Date.now(),
    isFinished: false,
    matchWinner: undefined,
    currentSetIndex: lastPoint.setIndex,
    sets: restoredSets,
    currentGame: restoredGame,
    currentServerTeam: lastPoint.servingTeam,
    isFirstServeFault: lastPoint.isSecondServe,
    pointsHistory: history,
    redoStack: nextRedoStack,
  };
}

/**
 * Redo last undone point with 100% exact state restoration
 */
export function redoLastPoint(state: MatchState): MatchState {
  if (!state.redoStack || state.redoStack.length === 0) return state;

  const redoStack = [...state.redoStack];
  const targetSnapshot = redoStack.pop()!;

  const restoredPoint = targetSnapshot.pointRecord;
  const newHistory = restoredPoint
    ? [...state.pointsHistory, restoredPoint]
    : state.pointsHistory;

  return {
    ...state,
    currentSetIndex: targetSnapshot.currentSetIndex,
    sets: targetSnapshot.sets.map((s) => ({ ...s })),
    currentGame: { ...targetSnapshot.currentGame },
    currentServerTeam: targetSnapshot.currentServerTeam,
    currentServerPlayerIndex: targetSnapshot.currentServerPlayerIndex,
    team1ServerPlayerIndex: targetSnapshot.team1ServerPlayerIndex,
    team2ServerPlayerIndex: targetSnapshot.team2ServerPlayerIndex,
    currentReceiverPlayerIndex: targetSnapshot.currentReceiverPlayerIndex,
    doublesRotation: targetSnapshot.doublesRotation
      ? JSON.parse(JSON.stringify(targetSnapshot.doublesRotation))
      : state.doublesRotation,
    isFirstServeFault: targetSnapshot.isFirstServeFault,
    isFinished: targetSnapshot.isFinished,
    matchWinner: targetSnapshot.matchWinner,
    updatedAt: Date.now(),
    pointsHistory: newHistory,
    redoStack,
  };
}

function parseScoreToPoints(display: string): number {
  if (display === '0') return 0;
  if (display === '15') return 1;
  if (display === '30') return 2;
  if (display === '40') return 3;
  if (display === 'AD') return 4;
  const num = parseInt(display, 10);
  return isNaN(num) ? 0 : num;
}

/**
 * Toggle 1st serve fault
 */
export function registerFirstServeFault(state: MatchState): MatchState {
  return {
    ...state,
    isFirstServeFault: true,
    updatedAt: Date.now(),
  };
}

/**
 * Register 2nd serve fault (Double Fault / เสิร์ฟเสียทั้ง 2 ลูก)
 * Immediately awards the point to the opposing team!
 */
export function registerSecondServeFault(state: MatchState): MatchState {
  const opponentTeam = state.currentServerTeam === 'team1' ? 'team2' : 'team1';
  const serverName =
    state[state.currentServerTeam].players[state.currentServerPlayerIndex]?.name ||
    state[state.currentServerTeam].name;

  return recordPoint(state, opponentTeam, {
    category: 'double_fault',
    stroke: 'serve',
    errorTeam: state.currentServerTeam,
    errorPlayerName: serverName,
    errorDetail: 'net',
  });
}

/**
 * Reset 1st serve fault (Let / เสิร์ฟใหม่)
 */
export function resetServeFault(state: MatchState): MatchState {
  return {
    ...state,
    isFirstServeFault: false,
    updatedAt: Date.now(),
  };
}

/**
 * Change who is currently serving (กำหนดผู้เสิร์ฟ)
 */
export function setServerTeam(state: MatchState, team: 'team1' | 'team2'): MatchState {
  const isDoubles = state.settings.type === 'doubles';
  const playerIndex = isDoubles
    ? (team === 'team1' ? (state.team1ServerPlayerIndex ?? 0) : (state.team2ServerPlayerIndex ?? 0))
    : 0;

  return {
    ...state,
    currentServerTeam: team,
    currentServerPlayerIndex: playerIndex,
    isFirstServeFault: false,
    updatedAt: Date.now(),
  };
}

/**
 * In doubles: toggle which player in the serving team is serving (สลับคนเสิร์ฟในทีมคู่)
 */
export function toggleDoublesServerPlayer(state: MatchState): MatchState {
  if (state.settings.type !== 'doubles') return state;
  const currentTeam = state.currentServerTeam;
  if (currentTeam === 'team1') {
    const nextIdx = ((state.team1ServerPlayerIndex ?? 0) + 1) % 2;
    return {
      ...state,
      team1ServerPlayerIndex: nextIdx,
      currentServerPlayerIndex: nextIdx,
      isFirstServeFault: false,
      updatedAt: Date.now(),
    };
  } else {
    const nextIdx = ((state.team2ServerPlayerIndex ?? 0) + 1) % 2;
    return {
      ...state,
      team2ServerPlayerIndex: nextIdx,
      currentServerPlayerIndex: nextIdx,
      isFirstServeFault: false,
      updatedAt: Date.now(),
    };
  }
}

/**
 * Update player names in active match
 */
export function updatePlayerNames(
  state: MatchState,
  t1Name: string,
  t2Name: string,
  t1Players?: string[],
  t2Players?: string[]
): MatchState {
  const updatedT1Players = t1Players && t1Players.length > 0
    ? t1Players.map((name, i) => ({
        id: state.team1.players[i]?.id || `p1_${i}`,
        name: name.trim() || `ผู้เล่น 1-${i + 1}`,
        shortName: (name.trim() || `1-${i + 1}`).slice(0, 3).toUpperCase(),
      }))
    : state.team1.players.map((p, i) => (i === 0 ? { ...p, name: t1Name } : p));

  const updatedT2Players = t2Players && t2Players.length > 0
    ? t2Players.map((name, i) => ({
        id: state.team2.players[i]?.id || `p2_${i}`,
        name: name.trim() || `ผู้เล่น 2-${i + 1}`,
        shortName: (name.trim() || `2-${i + 1}`).slice(0, 3).toUpperCase(),
      }))
    : state.team2.players.map((p, i) => (i === 0 ? { ...p, name: t2Name } : p));

  return {
    ...state,
    team1: {
      ...state.team1,
      name: t1Name.trim() || 'ทีม 1',
      players: updatedT1Players,
    },
    team2: {
      ...state.team2,
      name: t2Name.trim() || 'ทีม 2',
      players: updatedT2Players,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Choose who receives and/or which side receives the final serve on a Deciding Point (3-Deuce #3 or No-Ad 40-40)
 */
export function setDecidingReceiver(
  state: MatchState,
  options: { playerIndex?: number; serveCourt?: 'deuce' | 'ad' }
): MatchState {
  if (!isDecidingPointState(state.currentGame, state.settings.adRule)) {
    return state;
  }

  const receivingTeam: 'team1' | 'team2' = state.currentServerTeam === 'team1' ? 'team2' : 'team1';
  const isDoubles = state.settings.type === 'doubles' && state[receivingTeam].players.length > 1;

  let nextServeCourt = options.serveCourt ?? state.currentGame.decidingServeCourt;
  let nextPlayerIndex = options.playerIndex ?? state.currentGame.decidingReceiverPlayerIndex;

  if (isDoubles) {
    if (options.playerIndex !== undefined && options.serveCourt === undefined) {
      // Match court side to the chosen player's receiving box
      const chosenPlayer = state[receivingTeam].players[options.playerIndex];
      const rot = state.doublesRotation?.receivingPositions;
      if (rot && chosenPlayer) {
        const deucePlayerId = receivingTeam === 'team1' ? rot.team1Deuce : rot.team2Deuce;
        nextServeCourt = chosenPlayer.id === deucePlayerId ? 'deuce' : 'ad';
      } else {
        nextServeCourt = options.playerIndex === 0 ? 'deuce' : 'ad';
      }
    } else if (options.serveCourt !== undefined && options.playerIndex === undefined) {
      // Keep current chosen player if already picked, else match default player for that court
      if (nextPlayerIndex === undefined) {
        const rot = state.doublesRotation?.receivingPositions;
        if (rot) {
          const targetId =
            receivingTeam === 'team1'
              ? options.serveCourt === 'deuce'
                ? rot.team1Deuce
                : rot.team1Ad
              : options.serveCourt === 'deuce'
              ? rot.team2Deuce
              : rot.team2Ad;
          const idx = state[receivingTeam].players.findIndex((p) => p.id === targetId);
          nextPlayerIndex = idx >= 0 ? idx : options.serveCourt === 'deuce' ? 0 : 1;
        } else {
          nextPlayerIndex = options.serveCourt === 'deuce' ? 0 : 1;
        }
      }
    }
  } else {
    nextPlayerIndex = 0;
  }

  return {
    ...state,
    currentGame: {
      ...state.currentGame,
      decidingServeCourt: nextServeCourt,
      decidingReceiverPlayerIndex: nextPlayerIndex,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Update match Deuce rule mid-match and refresh current game display
 */
export function updateMatchAdRule(state: MatchState, adRule: AdRule): MatchState {
  if (state.settings.adRule === adRule) return state;

  let updatedGame = { ...state.currentGame };
  if (!updatedGame.isTiebreak) {
    const fmt = formatStandardGameScore(updatedGame.team1Points, updatedGame.team2Points, adRule);
    updatedGame = {
      ...updatedGame,
      team1Display: fmt.team1,
      team2Display: fmt.team2,
      isDeuce: fmt.isDeuce,
      deuceCount: fmt.deuceCount,
      decidingServeCourt: undefined,
      decidingReceiverPlayerIndex: undefined,
    };
  }

  return {
    ...state,
    settings: {
      ...state.settings,
      adRule,
    },
    currentGame: updatedGame,
    updatedAt: Date.now(),
  };
}

/**
 * Update whether players switch court sides (changeEnds) mid-match
 */
export function updateMatchChangeEnds(state: MatchState, changeEnds: boolean): MatchState {
  if (Boolean(state.settings.changeEnds) === Boolean(changeEnds)) return state;
  return {
    ...state,
    settings: {
      ...state.settings,
      changeEnds,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Compute detailed analytics statistics for both teams
 */
export function calculateMatchStats(pointsHistory: PointRecord[], sets: SetScore[]): {
  team1: TeamStats;
  team2: TeamStats;
} {
  const initStats = (): TeamStats => ({
    totalPointsWon: 0,
    servicePointsTotal: 0,
    servicePointsWon: 0,
    firstServesAttempted: 0,
    firstServesIn: 0,
    firstServePointsWon: 0,
    secondServesAttempted: 0,
    secondServesIn: 0,
    secondServePointsWon: 0,
    aces: 0,
    doubleFaults: 0,
    winners: 0,
    winnersBreakdown: { forehand: 0, backhand: 0, volley: 0, driveVolley: 0, smash: 0, dropShot: 0, returnWinner: 0 },
    unforcedErrors: 0,
    unforcedErrorsBreakdown: { net: 0, wide: 0, long: 0, frame: 0 },
    unforcedErrorsByStroke: { forehand: 0, backhand: 0, volley: 0, driveVolley: 0, smash: 0, dropShot: 0, lob: 0, return: 0 },
    breakPointsWon: 0,
    breakPointsOpportunities: 0,
    netPointsWon: 0,
    netPointsApproaches: 0,
    gamesWon: 0,
    setsWon: 0,
  });

  const t1 = initStats();
  const t2 = initStats();

  // Games and sets won
  sets.forEach((set) => {
    t1.gamesWon += set.team1Games;
    t2.gamesWon += set.team2Games;
    if (set.winner === 'team1') t1.setsWon += 1;
    if (set.winner === 'team2') t2.setsWon += 1;
  });

  pointsHistory.forEach((pt) => {
    const isWinnerT1 = pt.winnerTeam === 'team1';
    const winnerStats = isWinnerT1 ? t1 : t2;
    const loserStats = isWinnerT1 ? t2 : t1;

    const serverStats = pt.servingTeam === 'team1' ? t1 : t2;
    const isServerWinner = pt.servingTeam === pt.winnerTeam;

    winnerStats.totalPointsWon += 1;

    // Service stats
    serverStats.servicePointsTotal += 1;
    if (isServerWinner) {
      serverStats.servicePointsWon += 1;
    }

    const isSecondServePt = Boolean(pt.isSecondServe || pt.category === 'double_fault');
    if (!isSecondServePt) {
      serverStats.firstServesAttempted += 1;
      serverStats.firstServesIn += 1;
      if (isServerWinner) {
        serverStats.firstServePointsWon += 1;
      }
    } else {
      // Second serve point
      serverStats.firstServesAttempted += 1; // Had 1st serve attempt which faulted
      serverStats.secondServesAttempted += 1;
      if (pt.category !== 'double_fault') {
        serverStats.secondServesIn += 1;
      }
      if (isServerWinner) {
        serverStats.secondServePointsWon += 1;
      }
    }

    // Shot Categories
    if (pt.category === 'ace') {
      serverStats.aces += 1;
      serverStats.winners += 1;
    } else if (pt.category === 'double_fault') {
      serverStats.doubleFaults += 1;
      serverStats.unforcedErrors += 1;
    } else if (pt.category === 'winner') {
      winnerStats.winners += 1;
      if (pt.stroke === 'forehand') winnerStats.winnersBreakdown.forehand += 1;
      else if (pt.stroke === 'backhand') winnerStats.winnersBreakdown.backhand += 1;
      else if (pt.stroke === 'volley') {
        winnerStats.winnersBreakdown.volley += 1;
        winnerStats.netPointsWon += 1;
        winnerStats.netPointsApproaches += 1;
      } else if (pt.stroke === 'drive_volley') {
        winnerStats.winnersBreakdown.driveVolley += 1;
        winnerStats.netPointsWon += 1;
        winnerStats.netPointsApproaches += 1;
      } else if (pt.stroke === 'smash') {
        winnerStats.winnersBreakdown.smash += 1;
        winnerStats.netPointsWon += 1;
        winnerStats.netPointsApproaches += 1;
      } else if (pt.stroke === 'drop_shot') winnerStats.winnersBreakdown.dropShot += 1;
      else if (pt.stroke === 'return_winner') winnerStats.winnersBreakdown.returnWinner += 1;
    } else if (pt.category === 'unforced_error') {
      // Attribute error to the designated error team or loser
      const errorStats = pt.errorTeam ? (pt.errorTeam === 'team1' ? t1 : t2) : loserStats;
      errorStats.unforcedErrors += 1;
      if (pt.errorDetail === 'net') errorStats.unforcedErrorsBreakdown.net += 1;
      else if (pt.errorDetail === 'wide') errorStats.unforcedErrorsBreakdown.wide += 1;
      else if (pt.errorDetail === 'long') errorStats.unforcedErrorsBreakdown.long += 1;
      else if (pt.errorDetail === 'frame') errorStats.unforcedErrorsBreakdown.frame += 1;

      // Unforced error by stroke
      if (pt.errorStroke === 'forehand') errorStats.unforcedErrorsByStroke.forehand += 1;
      else if (pt.errorStroke === 'backhand') errorStats.unforcedErrorsByStroke.backhand += 1;
      else if (pt.errorStroke === 'volley') errorStats.unforcedErrorsByStroke.volley += 1;
      else if (pt.errorStroke === 'drive_volley') errorStats.unforcedErrorsByStroke.driveVolley += 1;
      else if (pt.errorStroke === 'smash') errorStats.unforcedErrorsByStroke.smash += 1;
      else if (pt.errorStroke === 'drop_shot') errorStats.unforcedErrorsByStroke.dropShot += 1;
      else if (pt.errorStroke === 'lob') errorStats.unforcedErrorsByStroke.lob += 1;
      else if (pt.errorStroke === 'return_winner' || pt.errorDetail === 'unforced_return') {
        errorStats.unforcedErrorsByStroke.return += 1;
      }
    }

    // Break points
    if (pt.isBreakPoint) {
      const receivingTeamStats = pt.servingTeam === 'team1' ? t2 : t1;
      receivingTeamStats.breakPointsOpportunities += 1;
      if (!isServerWinner) {
        receivingTeamStats.breakPointsWon += 1;
      }
    }
  });

  return { team1: t1, team2: t2 };
}
