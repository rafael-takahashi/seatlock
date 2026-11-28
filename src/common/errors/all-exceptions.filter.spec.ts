import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { REACHED_INTERCEPTOR } from '../logging/request-log';
import { AllExceptionsFilter, ErrorResponse } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let reply: jest.Mock;
  let filter: AllExceptionsFilter;
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  const response = {};

  beforeEach(() => {
    reply = jest.fn();
    filter = new AllExceptionsFilter({
      httpAdapter: { reply },
    } as unknown as HttpAdapterHost);
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const lines = (spy: jest.SpyInstance) =>
    (spy.mock.calls as string[][]).map(([line]) => line);

  const hostFor = (request: Record<string | symbol, unknown>) =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    }) as unknown as ArgumentsHost;

  const request = (overrides: Record<string | symbol, unknown> = {}) => ({
    method: 'GET',
    path: '/orders/abc',
    route: { path: '/orders/:id' },
    [REACHED_INTERCEPTOR]: true,
    ...overrides,
  });

  const sent = () => {
    const [res, body, status] = reply.mock.calls[0] as [
      unknown,
      ErrorResponse,
      number,
    ];
    return { res, body, status };
  };

  it('replies with the standard format for an HTTP exception', () => {
    filter.catch(
      new NotFoundException('Order abc not found'),
      hostFor(request()),
    );

    const { res, body, status } = sent();
    expect(res).toBe(response);
    expect(status).toBe(404);
    expect(body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Order abc not found',
      path: '/orders/abc',
      timestamp: expect.any(String) as string,
    });
  });

  it('keeps validation messages as a list', () => {
    filter.catch(
      new BadRequestException(['email must be an email', 'password too short']),
      hostFor(request()),
    );

    expect(sent().body.message).toEqual([
      'email must be an email',
      'password too short',
    ]);
  });

  it('hides the details of unknown errors and logs their stack', () => {
    filter.catch(new Error('db password is hunter2'), hostFor(request()));

    const { body, status } = sent();
    expect(status).toBe(500);
    expect(body.error).toBe('Internal Server Error');
    expect(body.message).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expect(lines(error)[0]).toContain('db password is hunter2');
  });

  it('hides the message of deliberate 5xx exceptions too', () => {
    filter.catch(
      new InternalServerErrorException('pool exhausted at 10.0.3.7'),
      hostFor(request()),
    );

    expect(sent().body.message).toBe('Internal server error');
  });

  it('logs a request line for errors thrown before the interceptor, like guard rejections', () => {
    filter.catch(
      new ForbiddenException('Insufficient role'),
      hostFor(
        request({ [REACHED_INTERCEPTOR]: undefined, user: { sub: 'u1' } }),
      ),
    );

    expect(lines(warn)).toEqual(['GET /orders/:id 403 user=u1']);
  });

  it('does not repeat the request line when the interceptor already logged it', () => {
    filter.catch(new NotFoundException(), hostFor(request()));

    expect(warn.mock.calls).toHaveLength(0);
  });

  it('falls back to the raw path for unmatched routes', () => {
    filter.catch(
      new NotFoundException('Cannot GET /nope'),
      hostFor({ method: 'GET', path: '/nope' }),
    );

    expect(lines(warn)).toEqual(['GET /nope 404']);
  });
});
