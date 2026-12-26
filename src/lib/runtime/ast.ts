import type { Tok } from './lexer';

export interface TypeRef {
  name: string;
  isConst: boolean;
  isStatic: boolean;
  tok: Tok;
}
export type Expr =
  | { e: 'num'; tok: Tok }
  | { e: 'chr'; tok: Tok }
  | { e: 'str'; tok: Tok }
  | { e: 'id'; tok: Tok }
  | { e: 'un'; op: string; a: Expr; tok: Tok }
  | { e: 'post'; op: string; a: Expr; tok: Tok }
  | { e: 'bin'; op: string; a: Expr; b: Expr; tok: Tok }
  | { e: 'set'; op: string; a: Expr; b: Expr; tok: Tok }
  | { e: 'cond'; c: Expr; a: Expr; b: Expr; tok: Tok }
  | { e: 'call'; name: Tok; args: Expr[]; tok: Tok }
  | { e: 'method'; obj: Expr; name: Tok; args: Expr[]; tok: Tok }
  | { e: 'field'; obj: Expr; name: Tok; tok: Tok }
  | { e: 'index'; a: Expr; i: Expr; tok: Tok }
  | { e: 'cast'; type: TypeRef; a: Expr; tok: Tok }
  | { e: 'list'; items: Expr[]; tok: Tok };

export interface Declarator {
  name: Tok;
  dims: (Expr | null)[];
  init: Expr | null;
  /** Constructor arguments, as in `DHT dht(2, DHT22);` */
  args: Expr[] | null;
}
export type Stmt =
  | { s: 'decl'; type: TypeRef; vars: Declarator[]; tok: Tok }
  | { s: 'enum'; items: { name: Tok; value: Expr | null }[]; tok: Tok }
  | { s: 'expr'; e: Expr; tok: Tok }
  | { s: 'if'; c: Expr; a: Stmt; b: Stmt | null; tok: Tok }
  | { s: 'for'; init: Stmt | null; c: Expr | null; step: Expr[]; body: Stmt; tok: Tok }
  | { s: 'while'; c: Expr; body: Stmt; tok: Tok }
  | { s: 'do'; c: Expr; body: Stmt; tok: Tok }
  | { s: 'switch'; e: Expr; cases: { value: Expr | null; body: Stmt[]; tok: Tok }[]; tok: Tok }
  | { s: 'block'; body: Stmt[]; tok: Tok }
  | { s: 'break' | 'continue' | 'empty'; tok: Tok }
  | { s: 'return'; e: Expr | null; tok: Tok };

export interface Param {
  type: TypeRef;
  name: Tok;
  dims: number;
}
export interface Func {
  type: TypeRef;
  name: Tok;
  params: Param[];
  body: Stmt[];
}
export interface Program {
  globals: Stmt[];
  funcs: Func[];
}
