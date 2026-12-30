// LICENSE : MIT
import { NativeModules } from 'react-native';
import * as PayjpCardForm from '../src/CardForm';
import * as PayjpApplePay from '../src/ApplePay';

// Unlike the mocks in the other tests, this one keeps every listener,
// which is what the real NativeEventEmitter does.
jest.mock('react-native', () => {
    const { EventEmitter } = jest.requireActual('events');
    const native = new EventEmitter();
    return {
        NativeModules: { native, RNPAYCardForm: {}, RNPAYApplePay: {} },
        NativeEventEmitter: class {
            addListener(name: string, listener: (...args: unknown[]) => void): { remove: () => void } {
                native.on(name, listener);
                return { remove: () => native.removeListener(name, listener) };
            }
        },
        processColor: jest.fn(),
    };
});

const { native } = NativeModules;
const token = { id: 'tok_123' };

describe('event delivery with more than one listener', () => {
    it('calls each card form listener once per event', () => {
        const a = { onCardFormCanceled: jest.fn(), onCardFormCompleted: jest.fn(), onCardFormProducedToken: jest.fn() };
        const b = { onCardFormCanceled: jest.fn(), onCardFormCompleted: jest.fn(), onCardFormProducedToken: jest.fn() };
        const unsubscribeA = PayjpCardForm.onCardFormUpdate(a);
        const unsubscribeB = PayjpCardForm.onCardFormUpdate(b);

        native.emit('onCardFormProducedToken', token);
        native.emit('onCardFormCompleted');
        native.emit('onCardFormCanceled');

        [a, b].forEach(observer => {
            expect(observer.onCardFormProducedToken.mock.calls).toEqual([[token]]);
            expect(observer.onCardFormCompleted).toHaveBeenCalledTimes(1);
            expect(observer.onCardFormCanceled).toHaveBeenCalledTimes(1);
        });
        unsubscribeA();
        unsubscribeB();
    });

    it('calls each Apple Pay listener once per event', () => {
        const error = { errorType: 'applepay', errorCode: 0, errorMessage: 'error' };
        const a = {
            onApplePayProducedToken: jest.fn(),
            onApplePayFailedRequestToken: jest.fn(),
            onApplePayCompleted: jest.fn(),
        };
        const b = {
            onApplePayProducedToken: jest.fn(),
            onApplePayFailedRequestToken: jest.fn(),
            onApplePayCompleted: jest.fn(),
        };
        const unsubscribeA = PayjpApplePay.onApplePayUpdate(a);
        const unsubscribeB = PayjpApplePay.onApplePayUpdate(b);

        native.emit('onApplePayProducedToken', token);
        native.emit('onApplePayFailedRequestToken', error);
        native.emit('onApplePayCompleted');

        [a, b].forEach(observer => {
            expect(observer.onApplePayProducedToken.mock.calls).toEqual([[token]]);
            expect(observer.onApplePayFailedRequestToken.mock.calls).toEqual([[error]]);
            expect(observer.onApplePayCompleted).toHaveBeenCalledTimes(1);
        });
        unsubscribeA();
        unsubscribeB();
    });

    it('keeps the other listener after one unsubscribes', () => {
        const a = jest.fn();
        const b = jest.fn();
        const unsubscribeA = PayjpCardForm.onCardFormUpdate({ onCardFormProducedToken: a });
        const unsubscribeB = PayjpCardForm.onCardFormUpdate({ onCardFormProducedToken: b });

        unsubscribeA();
        native.emit('onCardFormProducedToken', token);

        expect(a).not.toHaveBeenCalled();
        expect(b).toHaveBeenCalledTimes(1);
        unsubscribeB();
        native.emit('onCardFormProducedToken', token);
        expect(b).toHaveBeenCalledTimes(1);
    });
});
