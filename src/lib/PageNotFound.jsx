import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';


export default function PageNotFound({}) {
    const location = useLocation();
    const pageName = location.pathname.substring(1);

    useEffect(() => {
        const meta = document.createElement('meta');
        meta.name = 'prerender-status-code';
        meta.content = '404';
        document.head.appendChild(meta);
        return () => meta.remove();
    }, []);

    const { data: authData, isFetched } = useQuery({
        queryKey: ['user'],
        queryFn: async () => {
            try {
                const user = await base44.auth.me();
                return { user, isAuthenticated: true };
            } catch (error) {
                return { user: null, isAuthenticated: false };
            }
        }
    });

    return (
        <div className="flex min-h-screen items-center justify-center p-6 text-[#F0E4C8]">
            <div className="w-full max-w-md">
                <div className="space-y-6 text-center">
                    {/* 404 Error Code */}
                    <div className="space-y-3">
                        <h1 className="font-pixel text-5xl text-[#C89B3C] [text-shadow:3px_3px_0_#0a0806]">404</h1>
                        <div className="mx-auto h-0.5 w-16 bg-[#5A4630]"></div>
                    </div>

                    {/* Main Message */}
                    <div className="space-y-3">
                        <h2 className="font-pixel-display text-2xl font-bold uppercase tracking-wide text-[#E8C15A]">
                            Page Not Found
                        </h2>
                        <p className="leading-relaxed text-[#B9A98C]">
                            The page <span className="font-medium text-[#F0E4C8]">"{pageName}"</span> could not be found in this application.
                        </p>
                    </div>

                    {/* Admin Note */}
                    {isFetched && authData.isAuthenticated && authData.user?.role === 'admin' && (
                        <div className="mt-8 rounded border-2 border-[#5A4630] bg-[#241B15] p-4">
                            <div className="flex items-start space-x-3">
                                <div className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#3A2C20]">
                                    <div className="h-2 w-2 rounded-full bg-[#E8C15A]"></div>
                                </div>
                                <div className="space-y-1 text-left">
                                    <p className="text-sm font-medium text-[#E8C15A]">Admin Note</p>
                                    <p className="text-sm leading-relaxed text-[#B9A98C]">
                                        This could mean that the AI hasn't implemented this page yet. Ask it to implement it in the chat.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Action Button */}
                    <div className="pt-6">
                        <button
                            onClick={() => window.location.href = '/'}
                            className="inline-flex items-center rounded-none border-2 border-[#E8C15A] bg-[#C89B3C] px-4 py-2 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#1D1611] shadow-[inset_0_-2px_0_rgba(0,0,0,.2),0_3px_0_#0a0806] transition-colors hover:bg-[#E0B654] focus:outline-none focus:ring-2 focus:ring-[#E8C15A]"
                        >
                            <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            Go Home
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}