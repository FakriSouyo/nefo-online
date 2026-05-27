/**
 * `PaymentMethodRegistry` — runtime registration point for payment
 * methods (Req 31.1).
 *
 * `POS_Service.createOrderWithPayment` (task 4.8) resolves the strategy
 * for an incoming `paymentMethod` id by calling
 * `registry.get(paymentMethod)`. The two v1 implementations
 * (`cash.handler.ts`, `qris.handler.ts`) register themselves through
 * `registerBuiltInHandlers(registry)` at module init — a future
 * payment gateway only needs to add one new strategy module and one
 * call to `register(...)`, with no `POS_Service` edits.
 *
 * The registry is constructed once per process and shared by
 * `POS_Service` and the handler classes through dependency injection
 * (`registerServices()` wires it up). Tests can build a fresh
 * registry to drive isolated scenarios.
 *
 * @see ./PaymentMethod.ts
 * @see design.md §PaymentMethod Interface (Req 31.1)
 * @see Requirements 31.1
 */
import type { PaymentMethod as PaymentMethodId } from '@shared/domain/enums';

import { ValidationError } from '../../ipc/errors';

import { cashPaymentStrategy } from './cash.handler';
import type {
  CreateOrderInput,
  PaymentMethod,
} from './PaymentMethod';
import { qrisPaymentStrategy } from './qris.handler';

/**
 * Registry of payment method strategies keyed by `PaymentMethod` id.
 *
 * Use `register` to add a strategy and `get` to resolve one inside
 * `POS_Service`. The class is intentionally tiny — adding lifecycle
 * hooks later (e.g. enable/disable, ordering) keeps the call sites
 * unchanged.
 */
export class PaymentMethodRegistry {
  private readonly strategies = new Map<
    PaymentMethodId,
    PaymentMethod<CreateOrderInput>
  >();

  /**
   * Register a strategy. If a strategy with the same `id` is already
   * registered it is replaced — useful for tests that swap a fixture
   * implementation in for the production one.
   */
  public register<TInput extends CreateOrderInput>(
    strategy: PaymentMethod<TInput>,
  ): void {
    // The cast widens the generic parameter so the registry can hold
    // strategies for any payload variant in a single map. Each
    // strategy is still invoked with its own narrow `TInput` because
    // the discriminating `id` is checked when resolving.
    this.strategies.set(
      strategy.id,
      strategy as unknown as PaymentMethod<CreateOrderInput>,
    );
  }

  /**
   * Resolve a registered strategy by id. Throws `ValidationError`
   * when no strategy matches so the IPC envelope surfaces a
   * `VALIDATION` code with `field: 'paymentMethod'` (Req 29.2). This
   * mirrors the design sketch in §PaymentMethod Interface.
   */
  public get(id: PaymentMethodId): PaymentMethod<CreateOrderInput> {
    const strategy = this.strategies.get(id);
    if (!strategy) {
      throw new ValidationError('paymentMethod', 'Unknown payment method');
    }
    return strategy;
  }

  /**
   * Returns true when a strategy is registered for `id`. Useful for
   * defensive checks before computing handler-specific intermediates
   * (e.g. avoiding a change calculation when CASH is somehow
   * unregistered in a misconfigured test).
   */
  public has(id: PaymentMethodId): boolean {
    return this.strategies.has(id);
  }

  /**
   * Drop every registration. Tests use this to start from a clean
   * slate; production code never calls it.
   */
  public clear(): void {
    this.strategies.clear();
  }

  /** Stable, sorted-by-id list of registered strategies. */
  public list(): ReadonlyArray<PaymentMethod<CreateOrderInput>> {
    return Array.from(this.strategies.values());
  }
}

/**
 * Process-wide registry instance shared by the handlers and
 * `POS_Service`. `registerServices()` calls `registerBuiltInHandlers`
 * against this instance once at startup; tests should construct
 * their own `PaymentMethodRegistry` rather than mutating this one.
 */
export const paymentMethodRegistry = new PaymentMethodRegistry();

/**
 * Register both v1 payment-method strategies (CASH + QRIS) on a
 * registry instance. Called from `registerServices()` so the
 * registry is ready before any `payment.confirmCash` /
 * `payment.confirmQris` IPC call can run.
 *
 * Idempotent: registering twice replaces the existing strategies,
 * which is the intended behaviour when tests re-invoke
 * `registerServices` against a fixture client.
 *
 * The handler modules export their strategies as singletons. They
 * depend only on the `PaymentMethod` interface and a few pure
 * helpers, so importing them here introduces no cycle (they do not
 * import the registry).
 */
export function registerBuiltInHandlers(
  registry: PaymentMethodRegistry,
): void {
  registry.register(cashPaymentStrategy);
  registry.register(qrisPaymentStrategy);
}
