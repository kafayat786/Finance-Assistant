import { refundFAQs } from '../../../shared/refundPolicy.mjs';

export default function RefundPolicy({ onBack }) {
  return (
    <div className="h-full overflow-y-auto px-6 py-10">
      <article className="max-w-3xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
        >
          <i className="pi pi-arrow-left text-xs" />
          Back to Finance Assistant
        </button>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center">
            <i className="pi pi-refresh text-indigo-600 dark:text-indigo-300 text-lg" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-slate-800 dark:text-slate-100">Refund Policy</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Finance Assistant</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 mb-4">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 mb-2">Current billing status</h2>
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            The current version of Finance Assistant does not include in-app purchases, paid plans, or subscription billing.
            Since payments are not collected through the app, there are no in-app purchases to refund.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 mb-4">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 mb-2">A charge you do not recognize</h2>
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            If you see a charge that you believe is related to Finance Assistant, check the merchant details on your statement
            and contact the payment provider or merchant shown there.
          </p>
        </section>

        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
          This policy reflects the app&apos;s current billing functionality. It will need to be updated if payment features are added.
        </p>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-3">Frequently asked questions</h2>
          <div className="space-y-3">
            {refundFAQs.map(({ question, answer }) => (
              <details
                key={question}
                className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between gap-4 font-medium text-sm text-slate-800 dark:text-slate-100">
                  {question}
                  <i className="pi pi-chevron-down text-xs text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-4 text-sm leading-6 text-slate-600 dark:text-slate-300">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
