import json from '@rollup/plugin-json';
import babel from '@rollup/plugin-babel';
import replace from '@rollup/plugin-replace';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import sourcemaps from 'rollup-plugin-sourcemaps';
import typescript from '@rollup/plugin-typescript';
import sass from 'rollup-plugin-sass';
import autoprefixer from 'autoprefixer';
import postcss from 'postcss';
import terser from '@rollup/plugin-terser';

import sh from 'shelljs';
import pkg from './package.json';

const pkgsForSkippingCD = ['d3-interpolate', 'chroma-js', 'luxon'];
const extensions = ['.js', '.ts'];

const libraryName =
  pkg.name.indexOf('/') > 0 ? pkg.name.split('/')[1].toLocaleLowerCase() : pkg.name.toLocaleLowerCase();

export default {
  strictDeprecations: true,
  input: 'src/index.ts',

  output: [
    {
      file: pkg.main,
      name: 'md',
      format: 'umd',
      sourcemap: true,
      globals: {},
    },
    {
      file: pkg.module,
      format: 'esm',
      sourcemap: true,
    },
  ],
  // Indicate here external modules you don"t wanna include in your bundle (i.e.: "lodash")
  external: [],

  watch: {
    include: 'src/**',
  },

  plugins: [
    replace({
      preventAssignment: true,
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
      __VER__: JSON.stringify(pkg.version),
    }),

    resolve({
      browser: true,
      extensions,
      preferBuiltins: false,
    }),

    commonjs({
      include: /node_modules/,
    }),

    json(),

    typescript({
      tsconfig: './tsconfig.json',
      outDir: 'dist',
    }),

    babel({
      babelHelpers: 'runtime',
      extensions,
      exclude: /node_modules/,
      plugins: ['@babel/plugin-transform-runtime'],
    }),

    sass({
      api: 'modern',
      output: `dist/${libraryName}.css`,
      processor: (css) =>
        postcss([autoprefixer])
          .process(css, { from: undefined })
          .then((result) => result.css),
    }),

    sourcemaps(),

    terser(),

    copyDistToWebsite(),
  ],

  // @ts-expect-error Rollup parses config as JS, type annotations on onwarn params cause parse errors
  onwarn: (warning, warn) => {
    if (
      warning.code === 'CIRCULAR_DEPENDENCY' &&
      pkgsForSkippingCD.some((pkgName) => new RegExp(pkgName).test(warning.message))
    ) {
      return;
    }

    warn(warning);
  },
};

function copyDistToWebsite() {
  return {
    name: 'copyDistToWebsite',

    closeBundle() {
      const dtw = './website/static/dist-lib/';
      console.log('copying dist to website...');
      sh.rm('-rf', dtw);
      sh.cp('-R', './dist/', dtw);
    },
    // @ts-expect-error Rollup parses config as JS, type annotations on onLog params cause parse errors
    onLog(_level, log) {
      if (log.plugin === 'copyDistToWebsite' && log.pluginCode === 'MY_CD2W') {
        // We turn logs into warnings based on their code. This warnings
        // will not be passed back to the same plugin to avoid an
        // infinite loop, but other plugins will still receive it.
        console.warn(log);
        return false;
      }
    },
  };
}
