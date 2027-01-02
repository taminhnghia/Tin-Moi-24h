import React, { useState } from 'react';
import { RotateCcw, Users, Cpu } from 'lucide-react';

interface GameProps {
  onComplete: (score: number) => void;
}

/* =========================== 1. GOMOKU (13x13) =========================== */
const GOMOKU_SIZE = 13;

function checkGomokuWin(board: (null | 'X' | 'O')[][], r: number, c: number, player: 'X' | 'O'): boolean {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (let s = 1; s < 5; s++) {
      const nr = r + dr * s;
      const nc = c + dc * s;
      if (nr >= 0 && nr < GOMOKU_SIZE && nc >= 0 && nc < GOMOKU_SIZE && board[nr][nc] === player) count++;
      else break;
    }
    for (let s = 1; s < 5; s++) {
      const nr = r - dr * s;
      const nc = c - dc * s;
      if (nr >= 0 && nr < GOMOKU_SIZE && nc >= 0 && nc < GOMOKU_SIZE && board[nr][nc] === player) count++;
      else break;
    }
    if (count >= 5) return true;
  }
  return false;
}

function scoreGomokuCell(board: (null | 'X' | 'O')[][], r: number, c: number, player: 'X' | 'O'): number {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  let best = 0;
  for (const [dr, dc] of dirs) {
    let run = 1;
    let openEnds = 0;
    for (const sign of [1, -1]) {
      let k = 1;
      while (k < 5) {
        const nr = r + dr * k * sign;
        const nc = c + dc * k * sign;
        if (nr < 0 || nr >= GOMOKU_SIZE || nc < 0 || nc >= GOMOKU_SIZE) break;
        if (board[nr][nc] === player) {
          run++;
          k++;
        } else {
          if (board[nr][nc] === null) openEnds++;
          break;
        }
      }
    }
    if (run >= 5) best += 100000;
    else if (run === 4 && openEnds >= 1) best += openEnds === 2 ? 12000 : 2500;
    else if (run === 3 && openEnds === 2) best += 1200;
    else if (run === 3 && openEnds === 1) best += 180;
    else if (run === 2 && openEnds === 2) best += 90;
    else best += run * 5;
  }
  return best;
}

function pickGomokuAiMove(board: (null | 'X' | 'O')[][]): [number, number] | null {
  let bestMove: [number, number] | null = null;
  let bestScore = -1;
  const center = Math.floor(GOMOKU_SIZE / 2);
  for (let r = 0; r < GOMOKU_SIZE; r++) {
    for (let c = 0; c < GOMOKU_SIZE; c++) {
      if (board[r][c] !== null) continue;
      const atk = scoreGomokuCell(board, r, c, 'O');
      const def = scoreGomokuCell(board, r, c, 'X');
      const distPenalty = Math.abs(r - center) + Math.abs(c - center);
      const score = atk * 1.15 + def - distPenalty * 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestMove = [r, c];
      }
    }
  }
  return bestMove;
}

export const GomokuGame: React.FC<GameProps> = ({ onComplete }) => {
  const emptyBoard = () => Array.from({ length: GOMOKU_SIZE }, () => Array<null | 'X' | 'O'>(GOMOKU_SIZE).fill(null));
  const [board, setBoard] = useState(emptyBoard);
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [winner, setWinner] = useState<null | 'X' | 'O' | 'draw'>(null);
  const [vsAi, setVsAi] = useState(true);
  const [moves, setMoves] = useState(0);

  const reset = () => {
    setBoard(emptyBoard());
    setTurn('X');
    setWinner(null);
    setMoves(0);
  };

  const handleCell = (r: number, c: number) => {
    if (winner || board[r][c] !== null) return;
    const next = board.map((row) => [...row]);
    next[r][c] = turn;
    let nextMoves = moves + 1;
    if (checkGomokuWin(next, r, c, turn)) {
      setBoard(next);
      setMoves(nextMoves);
      setWinner(turn);
      onComplete(turn === 'X' ? Math.max(40, 120 - nextMoves * 2) : 20);
      return;
    }
    if (nextMoves >= GOMOKU_SIZE * GOMOKU_SIZE) {
      setBoard(next);
      setMoves(nextMoves);
      setWinner('draw');
      onComplete(30);
      return;
    }
    if (vsAi && turn === 'X') {
      const ai = pickGomokuAiMove(next);
      if (ai) {
        next[ai[0]][ai[1]] = 'O';
        nextMoves++;
        if (checkGomokuWin(next, ai[0], ai[1], 'O')) {
          setBoard(next);
          setMoves(nextMoves);
          setWinner('O');
          onComplete(20);
          return;
        }
      }
      setBoard(next);
      setMoves(nextMoves);
      setTurn('X');
    } else {
      setBoard(next);
      setMoves(nextMoves);
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setVsAi(true); reset(); }}
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1 cursor-pointer ${vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            <Cpu className="w-3.5 h-3.5" /> Đấu AI
          </button>
          <button
            onClick={() => { setVsAi(false); reset(); }}
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1 cursor-pointer ${!vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            <Users className="w-3.5 h-3.5" /> 2 Người
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold text-stone-700">
            {winner === 'draw' ? 'Hòa!' : winner ? `Thắng: ${winner === 'X' ? 'Đen (X)' : 'Đỏ (O)'}` : `Lượt: ${turn === 'X' ? 'Đen (X)' : 'Đỏ (O)'}`}
          </span>
          <button onClick={reset} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Ván mới
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          className="grid bg-amber-100 border-2 border-amber-800/60 w-fit mx-auto rounded"
          style={{ gridTemplateColumns: `repeat(${GOMOKU_SIZE}, minmax(24px, 28px))` }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                onClick={() => handleCell(r, c)}
                aria-label={`Ô ${r + 1}-${c + 1}`}
                className="aspect-square border border-amber-800/25 flex items-center justify-center hover:bg-amber-200/70 transition-colors cursor-pointer p-0"
              >
                {cell === 'X' && <span className="w-4/5 h-4/5 rounded-full bg-stone-900 shadow-sm block" />}
                {cell === 'O' && <span className="w-4/5 h-4/5 rounded-full bg-red-700 shadow-sm block" />}
              </button>
            )),
          )}
        </div>
      </div>
      <p className="text-[11px] text-stone-500 text-center">Nối 5 quân liên tiếp (ngang, dọc hoặc chéo) để chiến thắng. Bàn cờ 13×13 tối ưu di động.</p>
    </div>
  );
};

/* =========================== 2. CHESS (8x8) =========================== */
type ChessPiece = { side: 'w' | 'b'; type: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' };
const CHESS_GLYPH: Record<'w' | 'b', Record<ChessPiece['type'], string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};
const CHESS_VALUE: Record<ChessPiece['type'], number> = { K: 100, Q: 9, R: 5, B: 3, N: 3, P: 1 };

function initChessBoard(): (ChessPiece | null)[][] {
  const back: ChessPiece['type'][] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () => Array<ChessPiece | null>(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { side: 'b', type: back[c] };
    board[1][c] = { side: 'b', type: 'P' };
    board[6][c] = { side: 'w', type: 'P' };
    board[7][c] = { side: 'w', type: back[c] };
  }
  return board;
}

function getChessMoves(board: (ChessPiece | null)[][], r: number, c: number): [number, number][] {
  const p = board[r][c];
  if (!p) return [];
  const moves: [number, number][] = [];
  const inBounds = (nr: number, nc: number) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8;
  const addSlide = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) moves.push([nr, nc]);
        else {
          if (target.side !== p.side) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  };
  if (p.type === 'P') {
    const dir = p.side === 'w' ? -1 : 1;
    const startRow = p.side === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push([r + dir, c]);
      if (r === startRow && !board[r + dir * 2][c]) moves.push([r + dir * 2, c]);
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc) && board[r + dir][c + dc]?.side && board[r + dir][c + dc]!.side !== p.side) {
        moves.push([r + dir, c + dc]);
      }
    }
  } else if (p.type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
    }
  } else if (p.type === 'B') addSlide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
  else if (p.type === 'R') addSlide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  else if (p.type === 'Q') addSlide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
  else if (p.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
      }
    }
  }
  return moves;
}

export const ChessGame: React.FC<GameProps> = ({ onComplete }) => {
  const [board, setBoard] = useState(initChessBoard);
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [vsAi, setVsAi] = useState(true);
  const [winner, setWinner] = useState<'w' | 'b' | null>(null);
  const [scoreW, setScoreW] = useState(0);
  const [scoreB, setScoreB] = useState(0);

  const validTargets = selected ? getChessMoves(board, selected[0], selected[1]) : [];
  const isTarget = (r: number, c: number) => validTargets.some(([tr, tc]) => tr === r && tc === c);

  const reset = () => {
    setBoard(initChessBoard());
    setTurn('w');
    setSelected(null);
    setWinner(null);
    setScoreW(0);
    setScoreB(0);
  };

  const applyMove = (
    curBoard: (ChessPiece | null)[][],
    from: [number, number],
    to: [number, number],
    curScoreW: number,
    curScoreB: number,
  ) => {
    const next = curBoard.map((row) => [...row]);
    const moving = next[from[0]][from[1]]!;
    const captured = next[to[0]][to[1]];
    let nsW = curScoreW;
    let nsB = curScoreB;
    if (captured) {
      if (moving.side === 'w') nsW += CHESS_VALUE[captured.type];
      else nsB += CHESS_VALUE[captured.type];
    }
    next[to[0]][to[1]] =
      moving.type === 'P' && (to[0] === 0 || to[0] === 7)
        ? { side: moving.side, type: 'Q' }
        : moving;
    next[from[0]][from[1]] = null;
    if (captured?.type === 'K') {
      setBoard(next);
      setScoreW(nsW);
      setScoreB(nsB);
      setWinner(moving.side);
      setSelected(null);
      onComplete(moving.side === 'w' ? Math.max(40, nsW * 5 + 30) : 20);
      return { ended: true, next, nsW, nsB };
    }
    return { ended: false, next, nsW, nsB };
  };

  const handleSquare = (r: number, c: number) => {
    if (winner) return;
    if (selected && isTarget(r, c)) {
      const res = applyMove(board, selected, [r, c], scoreW, scoreB);
      if (res.ended) return;
      if (vsAi && turn === 'w') {
        const candidates: { from: [number, number]; to: [number, number]; weight: number }[] = [];
        for (let rr = 0; rr < 8; rr++) {
          for (let cc = 0; cc < 8; cc++) {
            const p = res.next[rr][cc];
            if (p?.side !== 'b') continue;
            for (const [tr, tc] of getChessMoves(res.next, rr, cc)) {
              const target = res.next[tr][tc];
              const weight = (target ? CHESS_VALUE[target.type] * 10 : 0) + (tr > rr ? 1 : 0) + Math.random();
              candidates.push({ from: [rr, cc], to: [tr, tc], weight });
            }
          }
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => b.weight - a.weight);
          const best = candidates[0];
          const aiRes = applyMove(res.next, best.from, best.to, res.nsW, res.nsB);
          if (aiRes.ended) return;
          setBoard(aiRes.next);
          setScoreW(aiRes.nsW);
          setScoreB(aiRes.nsB);
        } else {
          setBoard(res.next);
          setScoreW(res.nsW);
          setScoreB(res.nsB);
        }
        setTurn('w');
      } else {
        setBoard(res.next);
        setScoreW(res.nsW);
        setScoreB(res.nsB);
        setTurn(turn === 'w' ? 'b' : 'w');
      }
      setSelected(null);
      return;
    }
    const piece = board[r][c];
    if (piece && piece.side === turn) setSelected([r, c]);
    else setSelected(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setVsAi(true); reset(); }}
            className={`px-2.5 py-1 rounded-full border cursor-pointer ${vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            Đấu AI
          </button>
          <button
            onClick={() => { setVsAi(false); reset(); }}
            className={`px-2.5 py-1 rounded-full border cursor-pointer ${!vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            2 Người
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold text-stone-700">
            {winner ? `Thắng: ${winner === 'w' ? 'Trắng' : 'Đen'}` : `Trắng ${scoreW} – Đen ${scoreB} · Lượt ${turn === 'w' ? 'Trắng' : 'Đen'}`}
          </span>
          <button onClick={reset} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Mới
          </button>
        </div>
      </div>

      <div className="grid grid-cols-8 w-full max-w-[360px] mx-auto border-2 border-stone-800 rounded overflow-hidden shadow-sm">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const target = isTarget(r, c);
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => handleSquare(r, c)}
                className={`aspect-square flex items-center justify-center text-2xl sm:text-[26px] leading-none relative cursor-pointer select-none transition-colors ${
                  isSel ? 'bg-amber-300' : dark ? 'bg-stone-500/80' : 'bg-amber-50'
                }`}
              >
                {target && (
                  <span
                    className={`absolute rounded-full pointer-events-none ${
                      cell ? 'inset-0.5 border-2 border-red-600' : 'w-2.5 h-2.5 bg-red-600/70'
                    }`}
                  />
                )}
                {cell && (
                  <span className={cell.side === 'w' ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]' : 'text-stone-900'}>
                    {CHESS_GLYPH[cell.side][cell.type]}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      <p className="text-[11px] text-stone-500 text-center">Chạm quân để xem nước đi hợp lệ. Tốt đi tới cuối bàn tự phong Hậu. Bắt Vua để thắng nhanh.</p>
    </div>
  );
};

/* =========================== 3. CHINESE CHESS (XIANGQI 9x10) =========================== */
type XqPiece = { side: 'r' | 'b'; type: 'K' | 'A' | 'E' | 'H' | 'R' | 'C' | 'P' };
const XQ_CHAR: Record<'r' | 'b', Record<XqPiece['type'], string>> = {
  r: { K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵' },
  b: { K: '將', A: '士', E: '象', H: '馬', R: '車', C: '砲', P: '卒' },
};
const XQ_VAL: Record<XqPiece['type'], number> = { K: 100, R: 9, C: 5, H: 4, E: 2, A: 2, P: 1 };

function initXiangqiBoard(): (XqPiece | null)[][] {
  const b: (XqPiece | null)[][] = Array.from({ length: 10 }, () => Array<XqPiece | null>(9).fill(null));
  const back: XqPiece['type'][] = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R'];
  for (let c = 0; c < 9; c++) {
    b[0][c] = { side: 'b', type: back[c] };
    b[9][c] = { side: 'r', type: back[c] };
  }
  b[2][1] = { side: 'b', type: 'C' };
  b[2][7] = { side: 'b', type: 'C' };
  b[7][1] = { side: 'r', type: 'C' };
  b[7][7] = { side: 'r', type: 'C' };
  for (const c of [0, 2, 4, 6, 8]) {
    b[3][c] = { side: 'b', type: 'P' };
    b[6][c] = { side: 'r', type: 'P' };
  }
  return b;
}

function getXqMoves(board: (XqPiece | null)[][], r: number, c: number): [number, number][] {
  const p = board[r][c];
  if (!p) return [];
  const moves: [number, number][] = [];
  const inB = (nr: number, nc: number) => nr >= 0 && nr < 10 && nc >= 0 && nc < 9;
  const inPalace = (nr: number, nc: number, side: 'r' | 'b') =>
    nc >= 3 && nc <= 5 && (side === 'r' ? nr >= 7 && nr <= 9 : nr >= 0 && nr <= 2);

  if (p.type === 'R') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr;
      let nc = c + dc;
      while (inB(nr, nc)) {
        if (!board[nr][nc]) moves.push([nr, nc]);
        else {
          if (board[nr][nc]!.side !== p.side) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === 'C') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inB(nr, nc)) {
        if (!jumped) {
          if (!board[nr][nc]) moves.push([nr, nc]);
          else jumped = true;
        } else if (board[nr][nc]) {
          if (board[nr][nc]!.side !== p.side) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === 'H') {
    const steps: [number, number, number, number][] = [
      [-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1],
    ];
    for (const [dr, dc, br, bc] of steps) {
      const nr = r + dr;
      const nc = c + dc;
      if (inB(nr, nc) && !board[r + br][c + bc] && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
    }
  } else if (p.type === 'E') {
    for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      const nr = r + dr;
      const nc = c + dc;
      const crossed = p.side === 'r' ? nr < 5 : nr > 4;
      if (inB(nr, nc) && !crossed && !board[r + dr / 2][c + dc / 2] && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
    }
  } else if (p.type === 'A') {
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, p.side) && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
    }
  } else if (p.type === 'K') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, p.side) && board[nr][nc]?.side !== p.side) moves.push([nr, nc]);
    }
  } else if (p.type === 'P') {
    const dir = p.side === 'r' ? -1 : 1;
    const crossedRiver = p.side === 'r' ? r <= 4 : r >= 5;
    if (inB(r + dir, c) && board[r + dir][c]?.side !== p.side) moves.push([r + dir, c]);
    if (crossedRiver) {
      for (const dc of [-1, 1]) {
        if (inB(r, c + dc) && board[r][c + dc]?.side !== p.side) moves.push([r, c + dc]);
      }
    }
  }
  return moves;
}

export const ChineseChessGame: React.FC<GameProps> = ({ onComplete }) => {
  const [board, setBoard] = useState(initXiangqiBoard);
  const [turn, setTurn] = useState<'r' | 'b'>('r');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [vsAi, setVsAi] = useState(true);
  const [winner, setWinner] = useState<'r' | 'b' | null>(null);

  const valid = selected ? getXqMoves(board, selected[0], selected[1]) : [];
  const isTarget = (r: number, c: number) => valid.some(([tr, tc]) => tr === r && tc === c);

  const reset = () => {
    setBoard(initXiangqiBoard());
    setTurn('r');
    setSelected(null);
    setWinner(null);
  };

  const handleCell = (r: number, c: number) => {
    if (winner) return;
    if (selected && isTarget(r, c)) {
      const next = board.map((row) => [...row]);
      const cap = next[r][c];
      next[r][c] = next[selected[0]][selected[1]];
      next[selected[0]][selected[1]] = null;
      if (cap?.type === 'K') {
        setBoard(next);
        setWinner(turn);
        setSelected(null);
        onComplete(turn === 'r' ? 80 : 25);
        return;
      }
      if (vsAi && turn === 'r') {
        const list: { from: [number, number]; to: [number, number]; score: number }[] = [];
        for (let rr = 0; rr < 10; rr++) {
          for (let cc = 0; cc < 9; cc++) {
            if (next[rr][cc]?.side !== 'b') continue;
            for (const [tr, tc] of getXqMoves(next, rr, cc)) {
              const t = next[tr][tc];
              list.push({ from: [rr, cc], to: [tr, tc], score: (t ? XQ_VAL[t.type] * 10 : 0) + (tr > rr ? 1 : 0) + Math.random() });
            }
          }
        }
        if (list.length > 0) {
          list.sort((a, b) => b.score - a.score);
          const ai = list[0];
          const aiCap = next[ai.to[0]][ai.to[1]];
          next[ai.to[0]][ai.to[1]] = next[ai.from[0]][ai.from[1]];
          next[ai.from[0]][ai.from[1]] = null;
          if (aiCap?.type === 'K') {
            setBoard(next);
            setWinner('b');
            setSelected(null);
            onComplete(25);
            return;
          }
        }
        setBoard(next);
        setTurn('r');
      } else {
        setBoard(next);
        setTurn(turn === 'r' ? 'b' : 'r');
      }
      setSelected(null);
      return;
    }
    if (board[r][c]?.side === turn) setSelected([r, c]);
    else setSelected(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setVsAi(true); reset(); }}
            className={`px-2.5 py-1 rounded-full border cursor-pointer ${vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            Đấu AI
          </button>
          <button
            onClick={() => { setVsAi(false); reset(); }}
            className={`px-2.5 py-1 rounded-full border cursor-pointer ${!vsAi ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-300'}`}
          >
            2 Người
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold text-stone-700">
            {winner ? `Thắng: ${winner === 'r' ? 'Đỏ' : 'Đen'}` : `Lượt: ${turn === 'r' ? 'Đỏ (帥)' : 'Đen (將)'}`}
          </span>
          <button onClick={reset} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Mới
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="w-fit mx-auto bg-amber-100 border-2 border-amber-900/70 rounded p-1.5">
          {board.map((row, r) => (
            <React.Fragment key={r}>
              {r === 5 && (
                <div className="flex items-center justify-around py-1 text-[11px] font-bold tracking-[0.4em] text-amber-900/70 border-y border-amber-900/40 bg-amber-200/40">
                  <span>楚 河</span>
                  <span>漢 界</span>
                </div>
              )}
              <div className="grid grid-cols-9">
                {row.map((cell, c) => {
                  const isSel = selected?.[0] === r && selected?.[1] === c;
                  const target = isTarget(r, c);
                  return (
                    <button
                      key={`${r}-${c}`}
                      onClick={() => handleCell(r, c)}
                      className={`w-8 h-8 sm:w-9 sm:h-9 border border-amber-900/20 flex items-center justify-center relative cursor-pointer ${
                        isSel ? 'bg-amber-300/80' : 'hover:bg-amber-200/50'
                      }`}
                    >
                      {target && (
                        <span
                          className={`absolute rounded-full pointer-events-none ${
                            cell ? 'inset-0 border-2 border-red-600' : 'w-2.5 h-2.5 bg-red-600/70'
                          }`}
                        />
                      )}
                      {cell && (
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-50 border-2 flex items-center justify-center text-sm sm:text-base font-bold shadow-sm ${
                            cell.side === 'r' ? 'border-red-700 text-red-700' : 'border-stone-800 text-stone-900'
                          }`}
                        >
                          {XQ_CHAR[cell.side][cell.type]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-stone-500 text-center">Bàn Cờ Tướng 9×10 chuẩn luật chặn chân Mã/Tượng, Pháo ăn qua ngòi và Tốt qua sông.</p>
    </div>
  );
};
