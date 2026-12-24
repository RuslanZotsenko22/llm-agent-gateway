/**
 * Recursive descent parser for + - * / and parentheses.
 * The expression is written by a model, so it must never reach eval().
 */
export function evaluateExpression(source: string): number {
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/()]|\S/g) ?? [];
  let position = 0;

  const sum = (): number => {
    let value = product();
    while (tokens[position] === '+' || tokens[position] === '-') {
      value = tokens[position++] === '+' ? value + product() : value - product();
    }
    return value;
  };

  const product = (): number => {
    let value = unary();
    while (tokens[position] === '*' || tokens[position] === '/') {
      if (tokens[position++] === '*') {
        value *= unary();
      } else {
        const divisor = unary();
        if (divisor === 0) throw new Error('Division by zero');
        value /= divisor;
      }
    }
    return value;
  };

  const unary = (): number => {
    const token = tokens[position++];
    if (token === '-') return -unary();
    if (token === '(') {
      const value = sum();
      if (tokens[position++] !== ')') throw new Error('Missing closing parenthesis');
      return value;
    }
    if (token === undefined || !/^[\d.]+$/.test(token)) {
      throw new Error(token ? `Unexpected "${token}"` : 'Unexpected end of expression');
    }
    return Number(token);
  };

  const result = sum();
  if (position < tokens.length) throw new Error(`Unexpected "${tokens[position]}"`);
  return result;
}
