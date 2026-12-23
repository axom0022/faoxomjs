export function enableHighPrecisionInstances<T>(mesh: T): T;
export function setHighPrecisionMatrixAt<T>(mesh: T, index: number, matrix: { elements: ArrayLike<number> } | ArrayLike<number>): T;
export function getHighPrecisionMatrixAt<T>(mesh: any, index: number, target?: T): T | Float64Array;
