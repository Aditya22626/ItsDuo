export type User = {
    id: string;
    name: string;
    xp: number;
    streak: number;
    hearts: number;
    gems: number;
    goal: number;
    today_xp: number;
    today_lessons: number;
    completed: number;
    last_active: string;
};
export type State = 'locked' | 'available' | 'completed';
export type Lesson = {
    id: number;
    number: number;
    state: State;
};
export type Skill = {
    id: number;
    title: string;
    state: State;
    completed: number;
    lessons: Lesson[];
};
export type Unit = {
    id: number;
    title: string;
    color: string;
    guide: string;
    skills: Skill[];
};
export type Dashboard = {
    user: User;
    units: Unit[];
};
export type Exercise = {
    id: number;
    kind: 'choice' | 'bank' | 'match' | 'blank' | 'type';
    prompt: string;
    stimulus: string;
    options: string[] | {
        left: string[];
        right: string[];
    };
};
export type Session = {
    id: string;
    cursor: number;
    revision: number;
    total: number;
    status: 'active' | 'completed' | 'failed' | 'abandoned';
    mistakes: number;
    reward: number;
    exercise: Exercise | null;
    user: User;
};
export type Answer = string | Record<string, string>;
export type Feedback = {
    correct: boolean;
    expected: Answer;
    session: Session;
};
export type Rank = {
    name: string;
    xp: number;
    me: boolean;
};
const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
function learner() { let id = localStorage.getItem('itsduo-learner'); if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('itsduo-learner', id);
} return id; }
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const res = await fetch(`${base}/api${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-Learner-ID': learner() }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    const data = await res.json();
    if (!res.ok)
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.');
    return data as T;
}
