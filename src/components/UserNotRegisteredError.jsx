import React from 'react';

const UserNotRegisteredError = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10 text-[#F0E4C8]">
      <div className="w-full max-w-md rounded-lg border-2 border-[#C89B3C] bg-[#241B15] p-8 shadow-[inset_0_0_0_2px_#332820,0_5px_0_#0a0806,0_24px_50px_rgba(0,0,0,.55)]">
        <div className="text-center">
          <div className="mb-5 font-pixel text-[10px] tracking-widest text-[#C89B3C] [text-shadow:2px_2px_0_#15120F]">
            SKLEGGLE BATTLEGROUNDS
          </div>
          <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] shadow-[inset_0_-3px_0_rgba(0,0,0,.45)]">
            <svg className="h-8 w-8 text-[#E8C15A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="mb-4 font-pixel text-base leading-relaxed text-[#E8C15A] [text-shadow:2px_2px_0_#15120F]">ACCESS RESTRICTED</h1>
          <p className="mb-8 text-sm text-[#B9A98C]">
            You are not registered to use this application. Please contact the app administrator to request access.
          </p>
          <div className="rounded border border-[#5A4630] bg-[#1D1611] p-4 text-left text-sm text-[#B9A98C]">
            <p>If you believe this is an error, you can:</p>
            <ul className="mt-2 list-disc list-inside space-y-1">
              <li>Verify you are logged in with the correct account</li>
              <li>Contact the app administrator for access</li>
              <li>Try logging out and back in again</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserNotRegisteredError;