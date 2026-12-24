import { Chart } from 'chart.js';
import './styles/main.scss';

/**
 * The version of the underlying Chart.js library.
 */
export const cjVersion = Chart.version;

/**
 * Exports all chart types, components, core utilities, enums, helpers, and types from the library.
 */
export * from './charts';
export * from './components';
export * from './core';
export * from './enums';
export * from './helpers';
export * from './types';
