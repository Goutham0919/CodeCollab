import React from 'react';
import { useSelector } from 'react-redux';
import { BugAntIcon, ExclamationCircleIcon, InformationCircleIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';

const severityConfig = {
  error:   { label: 'Error',   cls: 'text-red-400   bg-red-900/20   border-red-800'   },
  warning: { label: 'Warning', cls: 'text-yellow-400 bg-yellow-900/20 border-yellow-800' },
  info:    { label: 'Info',    cls: 'text-blue-400  bg-blue-900/20  border-blue-800'  },
};

export default function BugPanel() {
  const { bugs } = useSelector(s => s.ai);

  if (!bugs.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-2">
        <BugAntIcon className="w-8 h-8 text-gray-700" />
        <p className="text-sm">No issues detected. Click "Bugs" to analyze your code.</p>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2 overflow-y-auto h-full">
      <p className="text-xs text-gray-500 mb-3">{bugs.length} issue{bugs.length !== 1 && 's'} found</p>
      {bugs.map((bug, i) => {
        const cfg = severityConfig[bug.severity] || severityConfig.info;
        return (
          <div key={i} className={clsx('rounded-lg border p-3 text-sm', cfg.cls)}>
            <div className="flex items-start gap-2">
              <ExclamationCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-medium">{cfg.label}</span>
                  {bug.line && <span className="text-xs opacity-60">Line {bug.line}</span>}
                </div>
                <p className="text-gray-300 text-xs">{bug.message}</p>
                {bug.suggestion && (
                  <p className="text-gray-400 text-xs mt-1 italic">💡 {bug.suggestion}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
