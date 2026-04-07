import { useEffect, useState } from 'react';
import { NavLink } from 'react-router'; // Fixed import
import { useDispatch, useSelector } from 'react-redux';
import axiosClient from '../utils/axiosClient';
import { logoutUser } from '../authSlice';

function Homepage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [problems, setProblems] = useState([]);
  const [solvedProblems, setSolvedProblems] = useState([]);
  const [problemError, setProblemError] = useState('');
  const [filters, setFilters] = useState({
    difficulty: 'all',
    tag: 'all',
    status: 'all' 
  });

  useEffect(() => {
    const fetchProblems = async () => {
      try {
        const { data } = await axiosClient.get('/problem/getAllProblem');
        setProblems(data);
        setProblemError('');
      } catch (error) {
        console.error('Error fetching problems:', error);
        setProblemError(typeof error.response?.data === 'string' ? error.response.data : 'Failed to fetch problems');
      }
    };

    const fetchSolvedProblems = async () => {
      try {
        const { data } = await axiosClient.get('/problem/problemSolvedByUser');
        setSolvedProblems(data);
      } catch (error) {
        console.error('Error fetching solved problems:', error);
      }
    };

    fetchProblems();
    if (user) fetchSolvedProblems();
  }, [user]);

  const handleLogout = () => {
    dispatch(logoutUser());
    setSolvedProblems([]); // Clear solved problems on logout
  };

  const filteredProblems = problems.filter(problem => {
    const difficultyMatch =
      filters.difficulty === 'all' ||
      String(problem.difficulty).toLowerCase() === filters.difficulty;
    const normalizedTags = Array.isArray(problem.tags) ? problem.tags : [problem.tags].filter(Boolean);
    const tagMatch =
      filters.tag === 'all' ||
      normalizedTags.some((tag) => String(tag).toLowerCase() === filters.tag.toLowerCase());
    const statusMatch = filters.status === 'all' || 
                      solvedProblems.some(sp => sp._id === problem._id);
    return difficultyMatch && tagMatch && statusMatch;
  });

  return (
    <div className="min-h-screen bg-base-200">
      {/* Navigation Bar */}
      <nav className="sticky top-0 z-20 border-b border-base-300 bg-base-100 px-6">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between py-4">
          <div>
            <div>
              <NavLink to="/" className="text-2xl font-semibold tracking-tight text-base-content">
                CodeMentor AI
              </NavLink>
              <p className="text-xs uppercase tracking-[0.18em] text-base-content/45">
                Coding Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
          <div className="dropdown dropdown-end">
            <div tabIndex={0} className="flex cursor-pointer items-center gap-3 rounded-xl border border-base-300 bg-base-200/70 px-4 py-2 hover:bg-base-200">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-base-content text-sm font-semibold text-base-100">
                {user?.firstName?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-base-content/90">{user?.firstName}</div>
                <div className="text-xs text-base-content/45">
                  {user?.role === 'admin' ? 'Administrator' : 'Learner'}
                </div>
              </div>
            </div>
            <ul className="mt-3 p-2 shadow menu menu-sm dropdown-content bg-base-100 rounded-box w-52">
              <li><button onClick={handleLogout}>Logout</button></li>
              {user?.role === 'admin' && <li><NavLink to="/admin">Admin</NavLink></li>}
            </ul>
          </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="container mx-auto p-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-4 mb-6">
          {/* New Status Filter */}
          <select 
            className="select select-bordered"
            value={filters.status}
            onChange={(e) => setFilters({...filters, status: e.target.value})}
          >
            <option value="all">All Problems</option>
            <option value="solved">Solved Problems</option>
          </select>

          <select 
            className="select select-bordered"
            value={filters.difficulty}
            onChange={(e) => setFilters({...filters, difficulty: e.target.value})}
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select 
            className="select select-bordered"
            value={filters.tag}
            onChange={(e) => setFilters({...filters, tag: e.target.value})}
          >
            <option value="all">All Tags</option>
            <option value="array">Array</option>
            <option value="linkedList">Linked List</option>
            <option value="graph">Graph</option>
            <option value="dp">DP</option>
          </select>
        </div>

        {/* Problems List */}
        <div className="grid gap-4">
          {problemError && (
            <div className="alert alert-error">
              <span>{problemError}</span>
            </div>
          )}
          {!problemError && filteredProblems.length === 0 && (
            <div className="alert">
              <span>No questions found yet. Create a problem first or change the filters.</span>
            </div>
          )}
          {filteredProblems.map(problem => (
            <div key={problem._id} className="card border border-base-300 bg-base-100 shadow-sm transition hover:border-base-content/15 hover:shadow-md">
              <div className="card-body">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="card-title">
                      <NavLink to={`/problem/${problem._id}`} className="hover:text-primary">
                        {problem.title}
                      </NavLink>
                    </h2>
                    {problem.tags?.length ? (
                      <p className="mt-1 text-sm text-base-content/60">
                        Topics: {formatTopic(problem.tags)}
                      </p>
                    ) : null}
                  </div>
                  {solvedProblems.some(sp => sp._id === problem._id) && (
                    <div className="badge badge-success gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Solved
                    </div>
                  )}
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  <div className={`badge ${getDifficultyBadgeColor(problem.difficulty)} badge-outline px-3 py-3 font-medium`}>
                    {String(problem.difficulty || '').toUpperCase()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const getDifficultyBadgeColor = (difficulty) => {
  switch (String(difficulty || '').toLowerCase()) {
    case 'easy': return 'badge-success';
    case 'medium': return 'badge-warning';
    case 'hard': return 'badge-error';
    default: return 'badge-neutral';
  }
};

const formatTopic = (topic) => {
  const values = Array.isArray(topic) ? topic : [topic].filter(Boolean);
  return values
    .map((value) => {
      const normalized = String(value || '');
      if (normalized === 'linkedList') return 'Linked List';
      if (normalized === 'dp') return 'Dynamic Programming';
      if (normalized === 'hashTable') return 'Hash Table';
      return normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : '';
    })
    .filter(Boolean)
    .join(', ');
};

export default Homepage;
