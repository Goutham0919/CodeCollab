import React from 'react';
import { useSelector } from 'react-redux';
import { CheckCircleIcon, XCircleIcon, ClockIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';

export default function ExecutionPanel() {
  const { executionResult, isExecuting } = useSelector(s => s.editor);

  if (!executionResult && !isExecuting) {
    return (
      <div className="h-32 flex items-center justify-center text-gray-600 text-sm">
        Run your code to see output here
      </div>
    );
  }

  if (isExecuting) {
    return (
      <div className="h-32 flex items-center justify-center gap-2 text-gray-400 text-sm">
        <div className="w-4 h-4 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        Executing in sandbox…
      </div>
    );
  }

  const { stdout, stderr, exitCode, timedOut, oomKilled, executionMs } = executionResult;
  const success = exitCode === 0 && !timedOut && !oomKilled;

  return (
    <div className="bg-gray-950 h-full flex flex-col text-xs font-mono">
      {/* Status bar */}
      <div className={clsx(
        'flex items-center gap-2 px-3 py-1.5 border-b text-xs',
        success ? 'border-green-900 text-green-400' : 'border-red-900 text-red-400'
      )}>
        {success
          ? <CheckCircleIcon className="w-3.5 h-3.5" />
          : <XCircleIcon className="w-3.5 h-3.5" />}
        <span>
          {timedOut   ? 'Execution timed out'
           : oomKilled ? 'Out of memory'
           : success   ? `Exited with code 0`
           : `Exited with code ${exitCode}`}
        </span>
        <span className="ml-auto flex items-center gap-1 text-gray-500">
          <ClockIcon className="w-3 h-3" />{executionMs}ms
        </span>
      </div>

      {/* Output */}
      <div className="flex-1 overflow-auto p-3 space-y-2">
        {stdout && (
          <div>
            <span className="text-gray-500 text-[10px] uppercase tracking-wide">stdout</span>
            <pre className="text-gray-300 whitespace-pre-wrap mt-0.5">{stdout}</pre>
          </div>
        )}
        {stderr && (
          <div>
            <span className="text-red-500 text-[10px] uppercase tracking-wide">stderr</span>
            <pre className="text-red-400 whitespace-pre-wrap mt-0.5">{stderr}</pre>
          </div>
        )}
        {!stdout && !stderr && (
          <span className="text-gray-600">(no output)</span>
        )}
      </div>
    </div>
  );
}
