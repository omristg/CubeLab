export type SetId = 'OLL' | 'PLL'
/** How cases are divided on screen. Picture angles and algorithms are the same in both. */
export type Grouping = 'academy' | 'classic'
export interface CubeCase { id: string; set: SetId; name: string; alg: string; groups: Record<Grouping, string> }
export interface Group { name: string; cases: CubeCase[] }
type Groups = [string, [string, string][]][]

/** Grouping, order and angle follow cube.academy; parentheses mark finger-trick chunks. */
const OLL: Groups = [
  ['Solved Cross', [
    ['27', "R U R' U (R U2 R')"],
    ['26', "(R U2 R') U' R U' R'"],
    ['21', "R U R' U (R U' R' U) R U2 R'"],
    ['22', "R U2 (R2 U') (R2 U') R2 U2 R"],
    ['24', "(R U R) D (R' U' R) D' R2"],
    ['25', "R2 D' (R U' R') D (R U R)"],
    ['23', "R2 D (R' U2 R) D' (R' U2 R')"],
  ]],
  ['T Shapes', [
    ['45', "F (R U R' U') F'"],
    ['33', "(R U R' U') (R' F R F')"],
  ]],
  ['Block Shapes', [
    ['6', "(r U2 R') U' R U' r'"],
    ['5', "(r' U2 R) U R' U r"],
  ]],
  ['Edges Only', [
    ['28', "(r U R' U') M (U R U' R')"],
    ['57', "(R U R' U') M' (U R U' r')"],
  ]],
  ['Lightning Shapes', [
    ['7', "r U R' U (R U2 r')"],
    ['8', "R' F' (r U' r') F2 R"],
    ['11', "r' (R2 U R' U R U2 R') U M'"],
    ['12', "r (R2 U' R U' R' U2 R) U' M"],
    ['40', "(f R' F' R) (U R U' R') S'"],
    ['39', "f' (r U r' U') (r' F r S)"],
  ]],
  ['P Shapes', [
    ['44', "F (U R U' R') F'"],
    ['43', "R' (U' F' U F) R"],
    ['31', "R' U' F (U R U' R') F' R"],
    ['32', "S (R U R' U') (R' F R f')"],
  ]],
  ['C Shapes', [
    ['46', "R' U' (R' F R F') U R"],
    ['34', "f R f' U' r' U' R U M'"],
  ]],
  ['Fish Shapes', [
    ['37', "(F R' F' R) (U R U' R')"],
    ['35', "R U2 R2' (F R F' R) U2 R'"],
    ['9', "(R U R' U') R' F (R2 U R' U') F'"],
    ['10', "R U R' U (R' F R F') R U2 R'"],
  ]],
  ['W Shapes', [
    ['38', "(R U R' U) R U' R' U' (R' F R F')"],
    ['36', "(L' U' L U') L' U L U (r U' r' F)"],
  ]],
  ['Hook Shapes', [
    ['48', "F (R U R' U') (R U R' U') F'"],
    ['47', "(F R' F' R) U2 (R U' R' U) R U2 R'"],
    ['54', "r U R' U (R U' R' U) R U2 r'"],
    ['53', "r' U' R U' (R' U R U') R' U2 r"],
    ['49', "r U' (r2' U) (r2 U) r2' U' r"],
    ['50', "r' U (r2 U') (r2' U') r2 U r'"],
  ]],
  ['Line Shapes', [
    ['51', "F (U R U' R') (U R U' R') F'"],
    ['52', "R' (F' U' F U') R U R' U R"],
    ['56', "r U r' (U R U' R') (U R U' R') r U' r'"],
    ['55', "R' F (R U R U') R2 F' R2 U' R' U (R U R')"],
  ]],
  ['L Shapes', [
    ['16', "r U r' (R U R' U') r U' r'"],
    ['15', "R' F' R (L' U' L U) R' F R"],
    ['13', "(F U R U') R2 F' R (U R U' R')"],
    ['14', "R' F (R U R') F' R (F U' F')"],
  ]],
  ['Awkward Shapes', [
    ['29', "r2 D' (r U r') D r2 U' (r' U' r)"],
    ['30', "F U (R U2 R' U') (R U2 R' U') F'"],
    ['41', "(R U R' U R U2 R') F (R U R' U') F'"],
    ['42', "R' U' F2 u' (R U R') D R2 B"],
  ]],
  ['Dot Cases', [
    ['1', "R U2 (R2 F R F') U2 (R' F R F')"],
    ['2', "f (U R U' R') S' (U R U' R') F'"],
    ['17', "(F R' F' R) U S' (R U' R') S"],
    ['19', "S' (R U R') S U' (R' F R F')"],
    ['18', "(r U R' U R U2 r') (r' U' R U' R' U2 r)"],
    ['4', "(R' F2 R2 U2 R') F' (R U2 R2 F2 R)"],
    ['20', "S R' U' (R U) (R U) R U' R' S'"],
    ['3', "(R' F2 R2 U2 R') F (R U2 R2 F2 R)"],
  ]],
]

const PLL: Groups = [
  ['Edges Only', [
    ['Ua', "(R U R' U) R' U' (R2 U' R') U R' U R"],
    ['Ub', "R' U R' U' (R3 U') R' U (R U R2)"],
    ['H', "M2 U' (M2 U2 M2) U' M2"],
    ['Z', "M' U' (M2 U') (M2 U') M' U2 M2"],
  ]],
  ['Corners Only', [
    ['Aa', "x (R' U R') D2 (R U' R') D2 R2 x'"],
    ['Ab', "x R2 D2 (R U R') D2 (R U' R) x'"],
    ['E', "x' (R U' R') D (R U R') D' (R U R') D (R U' R') D' x"],
  ]],
  ['Adjacent Swap', [
    ['T', "(R U R' U') R' F (R2 U' R') U' (R U R' F')"],
    ['F', "R' U' F' (R U R' U') R' F (R2 U' R') U' (R U R') U R"],
    ['Jb', "R U R' F' (R U R' U') R' F (R2 U' R')"],
    ['Ja', "x R2 (F R F' R) U2 (r' U r) U2 x'"],
    ['Ra', "(R U' R' U') R U R D (R' U' R D') R' U2 R'"],
    ['Rb', "(R' U2 R U2) R' F (R U R' U') R' F' R2"],
  ]],
  ['Diagonal Swap', [
    ['Y', "F (R U' R' U') R U R' F' (R U R' U') R' F R F'"],
    ['Na', "(R U R' U) R U R' F' (R U R' U') R' F (R2 U' R') U2 R U' R'"],
    ['Nb', "(R' U R U') R' (F' U' F) R U (R' U' R U') f R f'"],
    ['V', "(R' U R' U') R D' R' D R' (U D' R2 U' R2 D R2)"],
  ]],
  ['G Perms', [
    ['Ga', "R2 (U R' U R') U' R U' R2 (D U') R' U R D'"],
    ['Gb', "D R' U' R (U D') R2 U R' U (R U' R U') R2"],
    ['Gc', "D R2 (U' R U' R) U R' U R2 (D' U) R U' R'"],
    ['Gd', "R U R' (U' D) R2 U' R U' (R' U R' U) R2 D'"],
  ]],
]

const OLL_CLASSIC: [string, string[]][] = [
  ['Dot', ['1', '2', '3', '4', '17', '18', '19']],
  ['Square', ['5', '6']],
  ['Small Lightning', ['7', '8', '11', '12']],
  ['Fish', ['9', '10', '35', '37']],
  ['Knight', ['13', '14', '15', '16']],
  ['Corners Oriented', ['20', '28', '57']],
  ['Cross (OCLL)', ['21', '22', '23', '24', '25', '26', '27']],
  ['Awkward', ['29', '30', '41', '42']],
  ['P Shape', ['31', '32', '43', '44']],
  ['T Shape', ['33', '45']],
  ['C Shape', ['34', '46']],
  ['W Shape', ['36', '38']],
  ['Big Lightning', ['39', '40']],
  ['L Shape', ['47', '48', '49', '50', '53', '54']],
  ['Line', ['51', '52', '55', '56']],
]

const PLL_CLASSIC: [string, string[]][] = [
  ['Edges Only', ['H', 'Ua', 'Ub', 'Z']],
  ['Corners Only', ['Aa', 'Ab', 'E']],
  ['Adjacent Corners', ['F', 'Ga', 'Gb', 'Gc', 'Gd', 'Ja', 'Jb', 'Ra', 'Rb', 'T']],
  ['Diagonal Corners', ['Na', 'Nb', 'V', 'Y']],
]

const build = (set: SetId, groups: Groups, classic: [string, string[]][]): CubeCase[] =>
  groups.flatMap(([academy, list]) =>
    list.map(([key, alg]) => ({
      id: `${set}-${key}`,
      set,
      name: set === 'OLL' ? `OLL ${key}` : `${key} perm`,
      alg,
      groups: { academy, classic: classic.find(([, keys]) => keys.includes(key))![0] },
    })),
  )

export const CASES: CubeCase[] = [...build('OLL', OLL, OLL_CLASSIC), ...build('PLL', PLL, PLL_CLASSIC)]

export const caseById = (id: string) => CASES.find((c) => c.id === id)!

export function groupsOf(set: SetId, grouping: Grouping): Group[] {
  if (grouping === 'classic') {
    return (set === 'OLL' ? OLL_CLASSIC : PLL_CLASSIC).map(([name, keys]) => ({ name, cases: keys.map((k) => caseById(`${set}-${k}`)) }))
  }
  return (set === 'OLL' ? OLL : PLL).map(([name, list]) => ({ name, cases: list.map(([k]) => caseById(`${set}-${k}`)) }))
}
