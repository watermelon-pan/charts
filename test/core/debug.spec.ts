import { jest } from '@jest/globals';
import { debug, LogLevel } from '../../src/core/debug';

describe('Debug System', () => {
  let consoleSpy: {
    log: ReturnType<typeof jest.spyOn>;
    info: ReturnType<typeof jest.spyOn>;
    warn: ReturnType<typeof jest.spyOn>;
    error: ReturnType<typeof jest.spyOn>;
    group: ReturnType<typeof jest.spyOn>;
    groupEnd: ReturnType<typeof jest.spyOn>;
    table: ReturnType<typeof jest.spyOn>;
  };

  beforeEach(() => {
    // Reset debug configuration
    debug.configure({
      enabled: false,
      logLevel: LogLevel.WARN,
      modules: [],
    });

    // Spy on console methods
    consoleSpy = {
      log: jest.spyOn(console, 'log').mockImplementation(() => {}),
      info: jest.spyOn(console, 'info').mockImplementation(() => {}),
      warn: jest.spyOn(console, 'warn').mockImplementation(() => {}),
      error: jest.spyOn(console, 'error').mockImplementation(() => {}),
      group: jest.spyOn(console, 'group').mockImplementation(() => {}),
      groupEnd: jest.spyOn(console, 'groupEnd').mockImplementation(() => {}),
      table: jest.spyOn(console, 'table').mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    // Restore all spies
    Object.values(consoleSpy).forEach((spy) => spy.mockRestore());
  });

  describe('Configuration', () => {
    it('should be disabled by default after reset', () => {
      const config = debug.getConfig();
      expect(config.enabled).toBe(false);
    });

    it('should accept configuration changes', () => {
      debug.configure({
        enabled: true,
        logLevel: LogLevel.DEBUG,
        modules: ['test'],
      });

      const config = debug.getConfig();
      expect(config.enabled).toBe(true);
      expect(config.logLevel).toBe(LogLevel.DEBUG);
      expect(config.modules).toEqual(['test']);
    });

    it('should partially update configuration', () => {
      debug.configure({ enabled: true });
      debug.configure({ logLevel: LogLevel.INFO });

      const config = debug.getConfig();
      expect(config.enabled).toBe(true);
      expect(config.logLevel).toBe(LogLevel.INFO);
    });
  });

  describe('Module Filtering', () => {
    it('should log when no modules are specified', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.INFO });
      debug.info('test-module', 'Test message');

      expect(consoleSpy.info).toHaveBeenCalled();
    });

    it('should log when module matches', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.INFO, modules: ['test-module'] });
      debug.info('test-module', 'Test message');

      expect(consoleSpy.info).toHaveBeenCalled();
    });

    it('should not log when module does not match', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.INFO, modules: ['other-module'] });
      debug.info('test-module', 'Test message');

      expect(consoleSpy.info).not.toHaveBeenCalled();
    });
  });

  describe('Log Levels', () => {
    beforeEach(() => {
      debug.configure({ enabled: true });
    });

    it('should respect ERROR level', () => {
      debug.configure({ logLevel: LogLevel.ERROR });

      debug.error(undefined, 'Error');
      debug.warn(undefined, 'Warning');
      debug.info(undefined, 'Info');
      debug.debug(undefined, 'Debug');

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      expect(consoleSpy.warn).not.toHaveBeenCalled();
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should respect WARN level', () => {
      debug.configure({ logLevel: LogLevel.WARN });

      debug.error(undefined, 'Error');
      debug.warn(undefined, 'Warning');
      debug.info(undefined, 'Info');
      debug.debug(undefined, 'Debug');

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should respect INFO level', () => {
      debug.configure({ logLevel: LogLevel.INFO });

      debug.error(undefined, 'Error');
      debug.warn(undefined, 'Warning');
      debug.info(undefined, 'Info');
      debug.debug(undefined, 'Debug');

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
      expect(consoleSpy.info).toHaveBeenCalledTimes(1);
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should respect DEBUG level', () => {
      debug.configure({ logLevel: LogLevel.DEBUG });

      debug.error(undefined, 'Error');
      debug.warn(undefined, 'Warning');
      debug.info(undefined, 'Info');
      debug.debug(undefined, 'Debug');

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
      expect(consoleSpy.info).toHaveBeenCalledTimes(1);
      expect(consoleSpy.log).toHaveBeenCalledTimes(1);
    });
  });

  describe('Scoped Logger', () => {
    it('should create a scoped logger', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.DEBUG });
      const logger = debug.createLogger('my-module');

      logger.info('Test');

      expect(consoleSpy.info).toHaveBeenCalled();
      const callArgs = consoleSpy.info.mock.calls[0];
      expect(callArgs[0]).toContain('[my-module]');
    });

    it('should respect module filtering in scoped logger', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.INFO, modules: ['allowed'] });

      const allowedLogger = debug.createLogger('allowed');
      const blockedLogger = debug.createLogger('blocked');

      allowedLogger.info('Should log');
      blockedLogger.info('Should not log');

      expect(consoleSpy.info).toHaveBeenCalledTimes(1);
    });
  });

  describe('Performance Measurement', () => {
    beforeEach(() => {
      debug.configure({ enabled: true, logLevel: LogLevel.DEBUG });
    });

    it('should measure sync function execution', async () => {
      const result = await debug.measure(undefined, 'Test operation', () => {
        return 'result';
      });

      expect(result).toBe('result');
      expect(consoleSpy.log).toHaveBeenCalledTimes(2); // Start and finish logs
    });

    it('should measure async function execution', async () => {
      const result = await debug.measure(undefined, 'Async operation', async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return 'async result';
      });

      expect(result).toBe('async result');
      expect(consoleSpy.log).toHaveBeenCalledTimes(2);
    });

    it('should log errors in measured functions', async () => {
      const testError = new Error('Test error');

      await expect(
        debug.measure(undefined, 'Failing operation', () => {
          throw testError;
        }),
      ).rejects.toThrow('Test error');

      expect(consoleSpy.error).toHaveBeenCalled();
    });

    it('should not measure when disabled', async () => {
      debug.configure({ enabled: false });

      const result = await debug.measure(undefined, 'Test', () => 'result');

      expect(result).toBe('result');
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });
  });

  describe('Grouping', () => {
    it('should create log groups', () => {
      debug.configure({ enabled: true });

      debug.group(undefined, 'Test Group');
      debug.info(undefined, 'Inside group');
      debug.groupEnd();

      expect(consoleSpy.group).toHaveBeenCalled();
      expect(consoleSpy.groupEnd).toHaveBeenCalled();
    });
  });

  describe('Table Output', () => {
    it('should display data as table', () => {
      debug.configure({ enabled: true, logLevel: LogLevel.DEBUG });

      const data = [
        { name: 'Item 1', value: 100 },
        { name: 'Item 2', value: 200 },
      ];

      debug.table(undefined, data);

      expect(consoleSpy.log).toHaveBeenCalled();
      expect(consoleSpy.table).toHaveBeenCalledWith(data);
    });
  });

  describe('Message Formatting', () => {
    beforeEach(() => {
      debug.configure({ enabled: true, logLevel: LogLevel.INFO, timestamp: true, prefix: '[Test]' });
    });

    it('should include prefix in messages', () => {
      debug.info(undefined, 'Message');

      const callArgs = consoleSpy.info.mock.calls[0];
      expect(callArgs[0]).toContain('[Test]');
    });

    it('should include module name in messages', () => {
      debug.info('my-module', 'Message');

      const callArgs = consoleSpy.info.mock.calls[0];
      expect(callArgs[0]).toContain('[my-module]');
    });

    it('should include timestamp when enabled', () => {
      debug.configure({ timestamp: true });
      debug.info(undefined, 'Message');

      const callArgs = consoleSpy.info.mock.calls[0];
      expect(callArgs[0]).toMatch(/\[\d{4}-\d{2}-\d{2}T/);
    });

    it('should not include timestamp when disabled', () => {
      debug.configure({ timestamp: false });
      debug.info(undefined, 'Message');

      const callArgs = consoleSpy.info.mock.calls[0];
      expect(callArgs[0]).not.toMatch(/\[\d{4}-\d{2}-\d{2}T/);
    });
  });
});
