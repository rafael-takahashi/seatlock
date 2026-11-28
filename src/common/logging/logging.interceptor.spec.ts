import {
  CallHandler,
  ExecutionContext,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { UserRole } from '../../users/user.entity';
import { LoggingInterceptor } from './logging.interceptor';

describe('LoggingInterceptor', () => {
  const interceptor = new LoggingInterceptor();
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const lineOf = (spy: jest.SpyInstance): string =>
    (spy.mock.calls as string[][])[0][0];

  const contextFor = (
    request: Record<string, unknown>,
    statusCode = 200,
    type = 'http',
  ) =>
    ({
      getType: () => type,
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({ statusCode }),
      }),
    }) as unknown as ExecutionContext;

  const handlerReturning = (value: unknown): CallHandler => ({
    handle: () => of(value),
  });

  const handlerThrowing = (thrown: unknown): CallHandler => ({
    handle: () => throwError(() => thrown),
  });

  const ordersRequest = {
    method: 'GET',
    path: '/orders/9c5b1f2e-0000-4000-8000-000000000000',
    route: { path: '/orders/:id' },
    user: { sub: 'user-1', role: UserRole.USER },
  };

  it('logs the method, route pattern, status, duration and user on success', async () => {
    await lastValueFrom(
      interceptor.intercept(contextFor(ordersRequest), handlerReturning('ok')),
    );

    expect(lineOf(log)).toMatch(/^GET \/orders\/:id 200 \d+ms user=user-1$/);
  });

  it('passes the handler result through unchanged', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(contextFor(ordersRequest), handlerReturning('ok')),
    );

    expect(result).toBe('ok');
  });

  it('never logs the raw URL with ids or query strings', async () => {
    await lastValueFrom(
      interceptor.intercept(contextFor(ordersRequest), handlerReturning('ok')),
    );

    expect(lineOf(log)).not.toContain(ordersRequest.path);
  });

  it('logs HTTP exceptions as warnings with their status and rethrows', async () => {
    const thrown = new NotFoundException();

    await expect(
      lastValueFrom(
        interceptor.intercept(
          contextFor(ordersRequest),
          handlerThrowing(thrown),
        ),
      ),
    ).rejects.toBe(thrown);
    expect(lineOf(warn)).toMatch(/^GET \/orders\/:id 404 \d+ms/);
  });

  it('logs unknown errors as 500 errors', async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(
          contextFor(ordersRequest),
          handlerThrowing(new Error('boom')),
        ),
      ),
    ).rejects.toThrow('boom');
    expect(lineOf(error)).toMatch(/^GET \/orders\/:id 500 \d+ms/);
  });

  it('omits the user on anonymous requests', async () => {
    await lastValueFrom(
      interceptor.intercept(
        contextFor({
          method: 'GET',
          path: '/events',
          route: { path: '/events' },
        }),
        handlerReturning([]),
      ),
    );

    expect(lineOf(log)).toMatch(/^GET \/events 200 \d+ms$/);
  });

  it('ignores non-HTTP contexts', async () => {
    await lastValueFrom(
      interceptor.intercept(
        contextFor(ordersRequest, 200, 'rpc'),
        handlerReturning('ok'),
      ),
    );

    expect(log.mock.calls).toHaveLength(0);
  });
});
