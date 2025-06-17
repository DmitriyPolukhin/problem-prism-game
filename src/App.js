import React, { useState, useEffect, useRef, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, updateDoc, onSnapshot, runTransaction, arrayUnion, arrayRemove } from 'firebase/firestore';
import { nanoid } from 'nanoid';

// --- Firebase Configuration and Initialization ---
let firebaseApp;
let db;
let auth;
let userId; // Will store the authenticated user's ID

// For GitHub Pages deployment, we'll use environment variables
const appId = process.env.REACT_APP_APP_ID || 'problem-prism-default';
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID
};

// Initialize Firebase only once
if (Object.values(firebaseConfig).every(val => val) && !firebaseApp) {
  try {
    firebaseApp = initializeApp(firebaseConfig);
    db = getFirestore(firebaseApp);
    auth = getAuth(firebaseApp);
  } catch (e) {
    console.error("Failed to initialize Firebase:", e);
  }
}

function App() {
  const [gameId, setGameId] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [currentGame, setCurrentGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmModalMessage, setConfirmModalMessage] = useState('');
  const [confirmModalCallback, setConfirmModalCallback] = useState(null);
  
  // Validation states
  const [nameError, setNameError] = useState('');
  const [gameIdError, setGameIdError] = useState('');

  const confirmAction = useCallback(() => {
    if (confirmModalCallback) {
      confirmModalCallback();
    }
    setShowConfirmModal(false);
  }, [confirmModalCallback]);

  const cancelAction = useCallback(() => {
    setShowConfirmModal(false);
  }, []);

  const showConfirmation = useCallback((message, callback) => {
    setConfirmModalMessage(message);
    setConfirmModalCallback(() => callback); // Store callback
    setShowConfirmModal(true);
  }, []);

  // --- Firebase Authentication Effect ---
  useEffect(() => {
    if (!auth) {
      setError("Firebase Auth not initialized. Check firebaseConfig.");
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        userId = user.uid; // Set global userId
        setCurrentUserId(user.uid);
        setIsAuthReady(true);
      } else {
        try {
          await signInAnonymously(auth);
        } catch (authError) {
          console.error("Firebase Auth error:", authError);
          setError(`Authentication failed: ${authError.message}. Please try refreshing the page.`);
        } finally {
          setIsAuthReady(true);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // --- Game State Listener Effect ---
  useEffect(() => {
    if (!db || !isAuthReady || !gameId) return;

    const gameDocRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
    const unsubscribeGame = onSnapshot(gameDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const gameData = docSnap.data();
        setCurrentGame(gameData);
      } else {
        setCurrentGame(null);
        setError('Game not found or has ended.');
      }
    }, (err) => {
      console.error("Error listening to game state:", err);
      setError(`Failed to load game: ${err.message}`);
    });

    return () => unsubscribeGame();
  }, [isAuthReady, gameId, currentUserId, appId]);

  // Validation functions
  const validatePlayerName = (name) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return 'Name is required';
    }
    if (trimmedName.length < 2) {
      return 'Name must be at least 2 characters long';
    }
    if (trimmedName.length > 20) {
      return 'Name must be less than 20 characters long';
    }
    if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmedName)) {
      return 'Name can only contain letters, numbers, spaces, hyphens, and underscores';
    }
    return '';
  };

  const validateGameId = (id) => {
    const trimmedId = id.trim();
    if (!trimmedId) {
      return 'Game ID is required';
    }
    if (trimmedId.length < 4) {
      return 'Game ID must be at least 4 characters long';
    }
    if (trimmedId.length > 10) {
      return 'Game ID must be less than 10 characters long';
    }
    if (!/^[a-zA-Z0-9]+$/.test(trimmedId)) {
      return 'Game ID can only contain letters and numbers';
    }
    return '';
  };

  // Handle name input change with validation
  const handleNameChange = (e) => {
    const newName = e.target.value;
    setPlayerName(newName);
    setNameError(validatePlayerName(newName));
  };

  // Handle game ID input change with validation
  const handleGameIdChange = (e) => {
    const newGameId = e.target.value.toUpperCase(); // Convert to uppercase for consistency
    setGameId(newGameId);
    setGameIdError(validateGameId(newGameId));
  };

  // --- Lobby Actions ---
  const createGame = async () => {
    const nameValidationError = validatePlayerName(playerName);
    
    // Set validation error immediately
    setNameError(nameValidationError);
    
    if (!currentUserId) {
      setError('Please wait for authentication to complete.');
      return;
    }
    
    if (nameValidationError) {
      return; // Stop here if validation fails
    }
    
    // Clear all errors if validation passes
    setNameError('');
    setError('');
    setLoading(true);
    setError('');
    const newGameId = nanoid(6); // Generate a short game ID
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, newGameId);
      await setDoc(gameRef, {
        gameId: newGameId,
        status: 'lobby',
        players: {
          [currentUserId]: {
            name: playerName.trim(),
            isHost: true,
            isConnected: true,
            persona: '', // Will be assigned later
            constraint: '', // Will be assigned later
            ideas: [],
            sharedIdeas: []
          }
        },
        problem: '',
        currentRoundEndTime: null,
        timerPaused: false,
        pausedTimeRemaining: null,
        unifiedConcept: '',
        currentPlayerIndex: 0,
        round2Presenters: []
      });
      setGameId(newGameId);
    } catch (e) {
      console.error("Error creating game:", e);
      setError(`Failed to create game: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const joinGame = async () => {
    const nameValidationError = validatePlayerName(playerName);
    const gameIdValidationError = validateGameId(gameId);
    
    // Set validation errors immediately
    setNameError(nameValidationError);
    setGameIdError(gameIdValidationError);
    
    if (!currentUserId) {
      setError('Please wait for authentication to complete.');
      return;
    }
    
    if (nameValidationError || gameIdValidationError) {
      return; // Stop here if validation fails
    }
    
    // Clear all errors if validation passes
    setNameError('');
    setGameIdError('');
    setError('');
    setLoading(true);
    setError('');
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId.trim());
      await runTransaction(db, async (transaction) => {
        const gameDoc = await transaction.get(gameRef);
        if (!gameDoc.exists()) {
          throw new Error("Game does not exist!");
        }
        const gameData = gameDoc.data();
        if (gameData.status !== 'lobby') {
          throw new Error("Game has already started or ended.");
        }
        if (gameData.players && Object.keys(gameData.players).length >= 6) {
          throw new Error("Game is full (max 6 players).");
        }

        const newPlayers = {
          ...gameData.players,
          [currentUserId]: {
            name: playerName.trim(),
            isHost: false,
            isConnected: true,
            persona: '',
            constraint: '',
            ideas: [],
            sharedIdeas: []
          }
        };
        transaction.update(gameRef, { players: newPlayers });
      });
    } catch (e) {
      console.error("Error joining game:", e);
      if (e.message === "Game does not exist!") {
        setError("The Game ID you entered does not exist. Please check the ID or create a new game.");
      } else if (e.message === "Game has already started or ended.") {
        setError("The game has already started or ended. You can only join games in the lobby.");
      } else if (e.message === "Game is full (max 6 players).") {
        setError("The game is full. Please try another Game ID or create a new game.");
      } else {
        setError(`Failed to join game: ${e.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const leaveGame = async () => {
    if (!currentUserId || !gameId) return;

    showConfirmation("Are you sure you want to leave this game?", async () => {
      try {
        const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
        await runTransaction(db, async (transaction) => {
          const gameDoc = await transaction.get(gameRef);
          if (!gameDoc.exists()) return;
          const gameData = gameDoc.data();
          const updatedPlayers = { ...gameData.players };
          delete updatedPlayers[currentUserId];

          // If host leaves and there are other players, assign new host
          if (gameData.players[currentUserId]?.isHost && Object.keys(updatedPlayers).length > 0) {
            const newHostId = Object.keys(updatedPlayers)[0];
            updatedPlayers[newHostId].isHost = true;
          }

          transaction.update(gameRef, { players: updatedPlayers });

          // If no players left, delete the game
          if (Object.keys(updatedPlayers).length === 0) {
            transaction.delete(gameRef);
          }
        });
        setGameId('');
        setCurrentGame(null);
        setPlayerName(''); // Clear player name on leave
      } catch (e) {
        console.error("Error leaving game:", e);
        setError(`Failed to leave game: ${e.message}`);
      }
    });
  };

  // --- Start Game Logic (Host only) ---
  const startGame = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;

    setLoading(true);
    setError('');

    const problemCards = [
      "Design a mobile app for sustainable grocery shopping.",
      "Reimagine the airline boarding pass experience.",
      "Create a digital tool for remote team collaboration for a distributed team across 5 time zones.",
      "Develop a system for managing personal finances that encourages saving for young adults.",
      "Design an inclusive public transportation app for users with varying physical abilities.",
      "Re-envision the voting process to increase participation and trust.",
      "Create a platform for local community skill-sharing (e.g., gardening, cooking, DIY repair).",
      "Develop a gamified experience to encourage daily physical activity for office workers.",
      "Design an ethical AI assistant for personal scheduling.",
      "Reimagine online education to be more engaging and effective for K-12 students.",
    ];

    const personaCards = [
      "A 75-year-old retiree with limited tech experience, lives alone, values simplicity and trust.",
      "A busy working parent of three young children (ages 2, 5, 8), highly organized, time-constrained.",
      "A visually impaired university student, uses screen readers, relies on audio cues and logical navigation.",
      "A minimalist digital nomad, travels frequently, values portability, privacy, and essentialism.",
      "A budget-conscious college student, relies on public transport, seeks deals, environmentally aware.",
      "An avid gamer with a competitive streak, values progress, rewards, and social interaction.",
      "A small business owner, highly practical, seeks efficiency, skeptical of new tech without clear ROI.",
      "A highly anxious individual, prefers clear instructions, reassurance, and minimal cognitive load.",
      "An environmentally conscious activist, prioritizes sustainability, community, and impact.",
      "A data scientist who values precise information, customization, and analytical tools.",
    ];

    const constraintCards = [
      "Must be designed for a screen-less interface (e.g., voice, haptics).",
      "The primary color palette must be monochrome (black, white, and shades of one color).",
      "The solution cannot use a traditional login/password system.",
      "Must be profitable within the first six months (monetization strategy is key).",
      "The solution must be accessible offline or with very limited internet connectivity.",
      "Must incorporate a physical, tangible element (e.g., a device, a card).",
      "The entire user experience must be completed in under 3 clicks/taps or 1 spoken command.",
      "Cannot use any form of AI or machine learning.",
      "Must be designed for a group of at least 10 people to use simultaneously.",
      "The solution must be entirely open-source and free for all users, with no premium features.",
    ];

    try {
      const problem = problemCards[Math.floor(Math.random() * problemCards.length)];
      const updatedPlayers = {};
      const playerIds = Object.keys(currentGame.players);
      const shuffledPersonas = [...personaCards].sort(() => 0.5 - Math.random());
      const shuffledConstraints = [...constraintCards].sort(() => 0.5 - Math.random());

      playerIds.forEach((pId, index) => {
        updatedPlayers[pId] = {
          ...currentGame.players[pId],
          persona: shuffledPersonas[index % shuffledPersonas.length], // Assign randomly
          constraint: shuffledConstraints[index % shuffledConstraints.length], // Assign randomly
          ideas: [],
          sharedIdeas: [],
        };
      });

      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      await updateDoc(gameRef, {
        status: 'round1',
        problem: problem,
        players: updatedPlayers,
        currentRoundEndTime: null, // Timer will be started manually by host
        unifiedConcept: '',
        currentPlayerIndex: 0,
        round2Presenters: [...playerIds].sort(() => 0.5 - Math.random()), // Random order for presentation
      });
    } catch (e) {
      console.error("Error starting game:", e);
      setError(`Failed to start game: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const advanceRound = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;
    setLoading(true);
    setError('');
    const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);

    try {
      let nextStatus = '';
      let newEndTime = null;

      switch (currentGame.status) {
        case 'round1':
          nextStatus = 'round2';
          newEndTime = null; // Timer will be started manually for first presenter
          break;
        case 'round2':
          const currentPresenterIndex = currentGame.currentPlayerIndex;
          if (currentPresenterIndex < currentGame.round2Presenters.length - 1) {
            newEndTime = null; // Timer will be started manually for next presenter
          } else {
            nextStatus = 'round3';
            newEndTime = null; // Timer will be started manually for Round 3
          }
          break;
        case 'round3':
          nextStatus = 'finished';
          newEndTime = null;
          break;
        default:
          return; // Should not happen
      }

      const updateData = { status: nextStatus, currentRoundEndTime: newEndTime };
      if (nextStatus === 'round2' && currentGame.status === 'round1') {
        updateData.currentPlayerIndex = 0; // Reset for Round 2 start
      } else if (nextStatus === 'round2' && currentGame.status === 'round2') {
        updateData.currentPlayerIndex = currentGame.currentPlayerIndex + 1; // Advance presenter
        updateData.currentRoundEndTime = null; // Timer will be started manually for next presenter
      }

      await updateDoc(gameRef, updateData);
    } catch (e) {
      console.error("Error advancing round:", e);
      setError(`Failed to advance round: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const finishGame = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;

    showConfirmation("Are you sure you want to end the game?", async () => {
      setLoading(true);
      setError('');
      try {
        const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
        await updateDoc(gameRef, { status: 'finished', currentRoundEndTime: null });
      } catch (e) {
        console.error("Error finishing game:", e);
        setError(`Failed to finish game: ${e.message}`);
      } finally {
        setLoading(false);
      }
    });
  };

  // Start timer manually for current round
  const startTimer = async (customMinutes = null) => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;
    setLoading(true);
    setError('');
    
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      let timerDuration = 0;
      
      if (customMinutes) {
        timerDuration = customMinutes * 60 * 1000; // Custom minutes
      } else {
        switch (currentGame.status) {
          case 'round1':
            timerDuration = 10 * 60 * 1000; // 10 minutes
            break;
          case 'round2':
            timerDuration = 2 * 60 * 1000; // 2 minutes
            break;
          case 'round3':
            timerDuration = 20 * 60 * 1000; // 20 minutes
            break;
          default:
            return;
        }
      }
      
      await updateDoc(gameRef, {
        currentRoundEndTime: Date.now() + timerDuration
      });
    } catch (e) {
      console.error("Error starting timer:", e);
      setError(`Failed to start timer: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Pause timer
  const pauseTimer = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;
    setLoading(true);
    setError('');
    
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      const timeRemaining = Math.max(0, currentGame.currentRoundEndTime - Date.now());
      
      await updateDoc(gameRef, {
        currentRoundEndTime: null,
        timerPaused: true,
        pausedTimeRemaining: timeRemaining
      });
    } catch (e) {
      console.error("Error pausing timer:", e);
      setError(`Failed to pause timer: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Resume timer
  const resumeTimer = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;
    setLoading(true);
    setError('');
    
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      const newEndTime = Date.now() + (currentGame.pausedTimeRemaining || 0);
      
      await updateDoc(gameRef, {
        currentRoundEndTime: newEndTime,
        timerPaused: false,
        pausedTimeRemaining: null
      });
    } catch (e) {
      console.error("Error resuming timer:", e);
      setError(`Failed to resume timer: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Restart game with new conditions (Host only)
  const restartGame = async () => {
    if (!currentGame || !currentGame.players[currentUserId]?.isHost) return;
    
    showConfirmation("Are you sure you want to restart the game with new conditions? All progress will be lost.", async () => {
      setLoading(true);
      setError('');
      
      try {
        // Reset all players but keep them in the game
        const resetPlayers = {};
        Object.keys(currentGame.players).forEach(playerId => {
          resetPlayers[playerId] = {
            ...currentGame.players[playerId],
            persona: '',
            constraint: '',
            ideas: [],
            sharedIdeas: []
          };
        });
        
        const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
        await updateDoc(gameRef, {
          status: 'lobby',
          players: resetPlayers,
          problem: '',
          currentRoundEndTime: null,
          timerPaused: false,
          pausedTimeRemaining: null,
          unifiedConcept: '',
          currentPlayerIndex: 0,
          round2Presenters: []
        });
      } catch (e) {
        console.error("Error restarting game:", e);
        setError(`Failed to restart game: ${e.message}`);
      } finally {
        setLoading(false);
      }
    });
  };

  // Exit game (for all players)
  const exitGame = () => {
    showConfirmation("Are you sure you want to exit the game and return to main menu?", () => {
      setGameId('');
      setCurrentGame(null);
      setPlayerName('');
      setError('');
    });
  };

  // --- Components for different game states ---
  const renderGameContent = () => {
    if (!currentGame || !currentUserId) return null;

    const myPlayer = currentGame.players[currentUserId];
    if (!myPlayer) {
      return <div className="text-red-500 text-center">You are not a participant in this game.</div>;
    }

    const isHost = myPlayer.isHost;

    return (
      <div className="flex flex-col gap-4 p-4 md:p-8 bg-gray-50 rounded-lg shadow-xl min-h-[80vh]">
        <h2 className="text-3xl font-bold text-center text-indigo-800 mb-6">The Problem Prism</h2>

        {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-sm mb-4" role="alert">{error}</div>}
        {loading && <div className="text-center text-indigo-600 font-medium my-4">Loading...</div>}

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Panel: Problem, Persona, Constraint, Timer */}
          <div className="lg:w-1/3 flex flex-col gap-4">
            <GameInfoCard title="Game ID" content={currentGame.gameId} />
            <div className="bg-white p-4 rounded-lg shadow-md border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Your User ID</h3>
              <p className="text-gray-700 text-sm break-all">{currentUserId}</p>
            </div>

            <GameInfoCard title="The Problem" content={currentGame.problem || "Waiting for host to start..."} />

            {myPlayer.persona && (
              <GameInfoCard title="Your Persona" content={myPlayer.persona} />
            )}
            {myPlayer.constraint && (
              <GameInfoCard title="Your Constraint" content={myPlayer.constraint} />
            )}

            {currentGame.status !== 'lobby' && currentGame.status !== 'finished' && (
              <TimerDisplay 
                endTime={currentGame.currentRoundEndTime} 
                status={currentGame.status}
                isPaused={currentGame.timerPaused}
                pausedTimeRemaining={currentGame.pausedTimeRemaining}
              />
            )}

            <div className="bg-white p-4 rounded-lg shadow-md border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Players</h3>
              <ul className="list-disc list-inside text-gray-700">
                {Object.values(currentGame.players).map(player => (
                  <li key={player.name} className="text-sm">
                    {player.name} {player.isHost && <span className="font-bold text-indigo-600">(Host)</span>}
                    {currentUserId === Object.keys(currentGame.players).find(key => currentGame.players[key] === player) && <span className="text-green-600 font-semibold"> (You)</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Panel: Round Specific Content */}
          <div className="lg:w-2/3 flex flex-col gap-4">
            {currentGame.status === 'lobby' && (
              <Lobby currentUserId={currentUserId}
                currentGame={currentGame}
                onStartGame={startGame}
                isHost={isHost}
              />
            )}

            {currentGame.status === 'round1' && (
              <IdeationRound
                myPlayer={myPlayer}
                gameId={gameId}
                currentUserId={currentUserId}
                db={db}
                appId={appId}
                problem={currentGame.problem}
              />
            )}

            {currentGame.status === 'round2' && (
              <ShareRound
                currentGame={currentGame}
                currentUserId={currentUserId}
                db={db}
                appId={appId}
                onAdvanceRound={advanceRound}
                isHost={isHost}
              />
            )}

            {currentGame.status === 'round3' && (
              <ConceptRound
                currentGame={currentGame}
                currentUserId={currentUserId}
                db={db}
                appId={appId}
                isHost={isHost}
              />
            )}

            {currentGame.status === 'finished' && (
              <FinishedGame 
                currentGame={currentGame} 
                onRestartGame={restartGame}
                onExitGame={exitGame}
                isHost={isHost}
              />
            )}

            {/* Game Controls */}
            {currentGame.status !== 'finished' && currentGame.status !== 'lobby' && (
              <div className="flex flex-wrap justify-center gap-3 mt-6">
                {/* Host Controls */}
                {isHost && (
                  <>
                    {!currentGame.currentRoundEndTime && !currentGame.timerPaused ? (
                      <TimerControls 
                        currentGame={currentGame}
                        startTimer={startTimer}
                        loading={loading}
                      />
                    ) : (
                      <div className="flex gap-2">
                        {currentGame.timerPaused ? (
                          <button
                            onClick={resumeTimer}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                            disabled={loading}
                          >
                            Resume Timer
                          </button>
                        ) : (
                          <button
                            onClick={pauseTimer}
                            className="bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                            disabled={loading}
                          >
                            Pause Timer
                          </button>
                        )}
                      </div>
                    )}
                    <button
                      onClick={advanceRound}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                      disabled={loading}
                    >
                      {currentGame.status === 'round1' ? 'Advance to Round 2' :
                        (currentGame.status === 'round2' && currentGame.currentPlayerIndex < currentGame.round2Presenters.length - 1) ? 'Next Presenter' :
                          currentGame.status === 'round2' ? 'Advance to Round 3' : 'Finish Game'}
                    </button>
                    <button
                      onClick={finishGame}
                      className="bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                      disabled={loading}
                    >
                      End Game
                    </button>
                  </>
                )}
                {/* Leave Game Button - for all players */}
                <button
                  onClick={leaveGame}
                  className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                  disabled={loading}
                >
                  Leave Game
                </button>
              </div>
            )}
          </div>
        </div>

        {showConfirmModal && (
          <ConfirmModal
            message={confirmModalMessage}
            onConfirm={confirmAction}
            onCancel={cancelAction}
          />
        )}
      </div>
    );
  };

  // --- Main App Render ---
  if (!isAuthReady || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-indigo-600 text-xl font-semibold">Loading Application...</div>
      </div>
    );
  }

  if (error && !currentGame) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-red-50">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-lg" role="alert">
          <strong className="font-bold">Error:</strong>
          <span className="block sm:inline ml-2">{error}</span>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 block mx-auto bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  if (currentGame) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center p-4">
        {renderGameContent()}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md border border-gray-200">
        <h1 className="text-4xl font-extrabold text-center text-indigo-800 mb-8">The Problem Prism</h1>
        <p className="text-center text-gray-600 mb-6 text-sm">
          Challenge product designers to think on their feet, collaborate, and rapidly ideate solutions.
        </p>

        {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-sm mb-4" role="alert">{error}</div>}
        {loading && <div className="text-center text-indigo-600 font-medium my-4">Loading...</div>}

        <div className="space-y-4">
          <div>
            <label htmlFor="playerName" className="block text-gray-700 text-sm font-semibold mb-2">Your Name:</label>
            <input
              type="text"
              id="playerName"
              value={playerName}
              onChange={handleNameChange}
              placeholder="Enter your name (2-20 characters)"
              className={`w-full px-4 py-2 border rounded-lg focus:ring-indigo-500 focus:border-indigo-500 shadow-sm ${
                nameError ? 'border-red-500 bg-red-50' : 'border-gray-300'
              }`}
              disabled={loading}
            />
            {nameError && <p className="text-red-500 text-sm mt-1">{nameError}</p>}
          </div>

          <button
            onClick={createGame}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105"
            disabled={loading}
          >
            Create New Game
          </button>

          <div className="relative flex py-5 items-center">
            <div className="flex-grow border-t border-gray-300"></div>
            <span className="flex-shrink mx-4 text-gray-500">OR</span>
            <div className="flex-grow border-t border-gray-300"></div>
          </div>

          <div>
            <label htmlFor="gameIdInput" className="block text-gray-700 text-sm font-semibold mb-2">Game ID:</label>
            <input
              type="text"
              id="gameIdInput"
              value={gameId}
              onChange={handleGameIdChange}
              placeholder="Enter existing game ID (4-10 characters)"
              className={`w-full px-4 py-2 border rounded-lg focus:ring-indigo-500 focus:border-indigo-500 shadow-sm ${
                gameIdError ? 'border-red-500 bg-red-50' : 'border-gray-300'
              }`}
              disabled={loading}
            />
            {gameIdError && <p className="text-red-500 text-sm mt-1">{gameIdError}</p>}
          </div>

          <button
            onClick={joinGame}
            className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105"
            disabled={loading}
          >
            Join Game
          </button>
        </div>
        <p className="mt-8 text-xs text-gray-500 text-center">
          Your unique user ID: {currentUserId || "Authenticating..."}
        </p>
      </div>
    </div>
  );
}

// --- Reusable UI Components ---

const GameInfoCard = ({ title, content }) => (
  <div className="bg-white p-4 rounded-lg shadow-md border border-gray-200">
    <h3 className="text-lg font-semibold text-gray-800 mb-2">{title}</h3>
    <p className="text-gray-700 text-sm">{content}</p>
  </div>
);

const TimerDisplay = ({ endTime, status, isPaused, pausedTimeRemaining }) => {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (isPaused && pausedTimeRemaining !== null) {
      // Show paused time
      setTimeLeft(pausedTimeRemaining);
      return;
    }

    if (!endTime) {
      setTimeLeft(0);
      return;
    }

    const calculateTimeLeft = () => {
      const difference = endTime - Date.now();
      setTimeLeft(Math.max(0, difference));
    };

    calculateTimeLeft(); // Set initial time
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [endTime, status, isPaused, pausedTimeRemaining]);

  const minutes = Math.floor(timeLeft / (1000 * 60));
  const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);

  const getStatusText = () => {
    let statusText = '';
    switch (status) {
      case 'round1': statusText = 'Round 1: Ideation'; break;
      case 'round2': statusText = 'Round 2: Presentation'; break;
      case 'round3': statusText = 'Round 3: Concepting'; break;
      default: statusText = 'Timer';
    }
    return isPaused ? `${statusText} (PAUSED)` : statusText;
  };

  const getTimerColor = () => {
    if (isPaused) {
      return 'bg-gradient-to-r from-yellow-500 to-orange-600';
    }
    if (!endTime && !isPaused) {
      return 'bg-gradient-to-r from-gray-400 to-gray-600';
    }
    return 'bg-gradient-to-r from-blue-500 to-indigo-600';
  };

  // Show timer if there's an active timer, paused timer, or it's not in lobby/finished
  if (!endTime && !isPaused && status !== 'lobby' && status !== 'finished') {
    return (
      <div className="bg-gradient-to-r from-gray-400 to-gray-600 text-white p-4 rounded-lg shadow-lg text-center font-bold text-xl">
        <div>{getStatusText()}</div>
        <div className="text-2xl mt-2 text-gray-200">No Timer Set</div>
      </div>
    );
  }

  if (!endTime && !isPaused) {
    return null; // Don't show timer if no timer is set and not paused
  }

  return (
    <div className={`${getTimerColor()} text-white p-4 rounded-lg shadow-lg text-center font-bold text-xl`}>
      <div>{getStatusText()}</div>
      <div className="text-4xl mt-2">
        {minutes.toString().padStart(2, '0')}:{seconds.toString().padStart(2, '0')}
      </div>
    </div>
  );
};

const Lobby = ({ currentUserId, currentGame, onStartGame, isHost }) => (
  <div className="bg-white p-6 rounded-lg shadow-xl border border-gray-200 text-center flex flex-col items-center">
    <h3 className="text-2xl font-bold text-indigo-700 mb-4">Lobby</h3>
    <p className="text-gray-700 mb-4">Waiting for players to join. Share this Game ID:</p>
    <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 text-2xl font-mono p-3 rounded-lg select-all mb-6 break-all">
      {currentGame.gameId}
    </div>

    <h4 className="text-xl font-semibold text-gray-800 mb-3">Joined Players:</h4>
    <ul className="list-none p-0 mb-6 w-full max-w-xs">
      {Object.values(currentGame.players).map((player) => (
        <li key={player.name} className="bg-gray-100 p-2 rounded-md mb-2 flex justify-between items-center text-gray-700">
          <span>{player.name}</span>
          {player.isHost && <span className="font-bold text-indigo-600 text-sm">(Host)</span>}
          {currentUserId === Object.keys(currentGame.players).find(key => currentGame.players[key] === player) && <span className="text-green-600 font-semibold text-sm">(You)</span>}
        </li>
      ))}
    </ul>
    {isHost && (
      <button
        onClick={onStartGame}
        className={`bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105`}
      >
        Start Game ({Object.keys(currentGame.players).length}/6 players)
      </button>
    )}
    {!isHost && (
      <p className="text-gray-600 text-sm italic">Waiting for the host to start the game...</p>
    )}
    
    {/* Leave Game Button for Lobby */}
    <button
      onClick={() => {
        if (window.confirm("Are you sure you want to leave this game?")) {
          // Navigate back to main menu
          window.location.reload();
        }
      }}
      className="mt-4 bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-6 rounded-lg shadow-md transition-all duration-200"
    >
      Leave Game
    </button>
  </div>
);

const IdeationRound = ({ myPlayer, gameId, currentUserId, db, appId, problem }) => {
  const [currentIdea, setCurrentIdea] = useState('');
  const [ideaError, setIdeaError] = useState('');
  const [expandedIdea, setExpandedIdea] = useState('');
  const [expandingIdea, setExpandingIdea] = useState(false);
  const [expandError, setExpandError] = useState('');

  const addIdea = async () => {
    if (!currentIdea.trim()) {
      setIdeaError('Idea cannot be empty.');
      return;
    }
    setIdeaError('');
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      await updateDoc(gameRef, {
        [`players.${currentUserId}.ideas`]: arrayUnion(currentIdea.trim())
      });
      setCurrentIdea('');
      setExpandedIdea('');
    } catch (e) {
      console.error("Error adding idea:", e);
      setIdeaError(`Failed to add idea: ${e.message}`);
    }
  };

  const removeIdea = async (ideaToRemove) => {
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, gameId);
      await updateDoc(gameRef, {
        [`players.${currentUserId}.ideas`]: arrayRemove(ideaToRemove)
      });
    } catch (e) {
      console.error("Error removing idea:", e);
      setIdeaError(`Failed to remove idea: ${e.message}`);
    }
  };

  const expandIdeaWithGemini = async () => {
    if (!currentIdea.trim()) {
      setExpandError('Please type an idea to expand.');
      return;
    }
    setExpandingIdea(true);
    setExpandError('');
    setExpandedIdea('');

    try {
      const prompt = `You are an expert product designer. Given the following design problem, user persona, and design constraint, elaborate on the provided initial idea.
**Design Problem:** ${problem}
**User Persona:** ${myPlayer.persona}
**Design Constraint:** ${myPlayer.constraint}
**Initial Idea:** ${currentIdea}

Elaborate on this 'Initial Idea' by providing a more detailed description and suggesting 2-3 additional features or considerations that align with the persona and constraint. Present the output concisely as a few bullet points, focusing on practical design elements.`;

      let chatHistory = [];
      chatHistory.push({ role: "user", parts: [{ text: prompt }] });
      const payload = { contents: chatHistory };
      const apiKey = process.env.REACT_APP_GEMINI_API_KEY;
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Gemini API error: ${errorData.error.message || response.statusText}`);
      }

      const result = await response.json();
      if (result.candidates && result.candidates.length > 0 &&
        result.candidates[0].content && result.candidates[0].content.parts &&
        result.candidates[0].content.parts.length > 0) {
        const text = result.candidates[0].content.parts[0].text;
        setExpandedIdea(text);
      } else {
        setExpandError("No expanded idea could be generated. Please try again with a different idea.");
      }
    } catch (e) {
      console.error("Error expanding idea with Gemini:", e);
      setExpandError(`Failed to expand idea: ${e.message}`);
    } finally {
      setExpandingIdea(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-xl border border-gray-200">
      <h3 className="text-2xl font-bold text-indigo-700 mb-4">Round 1: Silent Ideation</h3>
      <p className="text-gray-700 mb-4">
        Individually brainstorm solutions based on your secret **Persona** and **Constraint**.
        Focus on generating a high quantity of ideas without judgment.
      </p>

      <div className="mb-4">
        <label htmlFor="newIdea" className="block text-gray-700 text-sm font-semibold mb-2">Your Idea:</label>
        <textarea
          id="newIdea"
          value={currentIdea}
          onChange={(e) => setCurrentIdea(e.target.value)}
          placeholder="Type your idea here..."
          rows="3"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 shadow-sm resize-y"
        ></textarea>
        {ideaError && <p className="text-red-500 text-sm mt-1">{ideaError}</p>}
        <div className="flex gap-3 mt-3">
          <button
            onClick={addIdea}
            className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          >
            Add Idea
          </button>
          <button
            onClick={expandIdeaWithGemini}
            className={`bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105 ${expandingIdea ? 'opacity-70 cursor-not-allowed' : ''}`}
            disabled={expandingIdea || !currentIdea.trim()}
          >
            {expandingIdea ? 'Expanding...' : '✨ Expand Idea'}
          </button>
        </div>
      </div>

      {expandError && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-sm mb-4" role="alert">{expandError}</div>}
      {expandedIdea && (
        <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
          <h4 className="text-lg font-semibold text-green-800 mb-2">Expanded Idea from Gemini:</h4>
          <p className="text-gray-800 whitespace-pre-wrap">{expandedIdea}</p>
          <button
            onClick={() => {
              setCurrentIdea(expandedIdea);
              setExpandedIdea('');
            }}
            className="mt-3 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          >
            Use Expanded Idea (loads to input)
          </button>
        </div>
      )}

      <div>
        <h4 className="text-xl font-semibold text-gray-800 mb-3">Your Ideas:</h4>
        {myPlayer.ideas && myPlayer.ideas.length > 0 ? (
          <ul className="list-disc list-inside space-y-2 text-gray-700">
            {myPlayer.ideas.map((idea, index) => (
              <li key={index} className="flex justify-between items-start bg-gray-50 p-3 rounded-md border border-gray-200">
                <span className="flex-grow mr-2">{idea}</span>
                <button
                  onClick={() => removeIdea(idea)}
                  className="text-red-500 hover:text-red-700 text-sm"
                  aria-label="Remove idea"
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-500 italic">No ideas yet. Start brainstorming!</p>
        )}
      </div>
    </div>
  );
};

const ShareRound = ({ currentGame, currentUserId, db, appId, onAdvanceRound, isHost }) => {
  const currentPresenterId = currentGame.round2Presenters[currentGame.currentPlayerIndex];
  const isMyTurnToPresent = currentPresenterId === currentUserId;
  const currentPresenter = currentGame.players[currentPresenterId];

  const [selectedIdeasToShare, setSelectedIdeasToShare] = useState(currentPresenter?.sharedIdeas || []);
  const [shareError, setShareError] = useState('');

  useEffect(() => {
    if (currentPresenter) {
      setSelectedIdeasToShare(currentPresenter.sharedIdeas || []);
    }
  }, [currentPresenter]);

  const handleIdeaSelection = (idea) => {
    setSelectedIdeasToShare(prev =>
      prev.includes(idea)
        ? prev.filter(i => i !== idea)
        : [...prev, idea]
    );
  };

  const saveSharedIdeas = async () => {
    if (selectedIdeasToShare.length === 0) {
      setShareError('Please select at least one idea to share.');
      return;
    }
    if (selectedIdeasToShare.length > 3) {
      setShareError('Please select a maximum of 3 ideas to share.');
      return;
    }
    setShareError('');
    try {
      const gameRef = doc(db, `artifacts/${appId}/public/data/games`, currentGame.gameId);
      await updateDoc(gameRef, {
        [`players.${currentUserId}.sharedIdeas`]: selectedIdeasToShare
      });
    } catch (e) {
      console.error("Error saving shared ideas:", e);
      setShareError(`Failed to save shared ideas: ${e.message}`);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-xl border border-gray-200">
      <h3 className="text-2xl font-bold text-indigo-700 mb-4">Round 2: Perspective Share & Converge</h3>
      <p className="text-gray-700 mb-4">
        Each designer reveals their **Persona** and **Constraint** and presents their top 2-3 ideas.
      </p>

      {currentPresenter ? (
        <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h4 className="text-xl font-semibold text-blue-800 mb-2">
            Current Presenter: <span className="font-bold">{currentPresenter.name}</span>
            {currentPresenterId === currentUserId && <span className="text-green-600"> (You)</span>}
          </h4>
          <p className="text-blue-700 mb-2">
            **Persona:** {currentPresenter.persona}
          </p>
          <p className="text-blue-700 mb-3">
            **Constraint:** {currentPresenter.constraint}
          </p>
          {currentPresenter.sharedIdeas && currentPresenter.sharedIdeas.length > 0 ? (
            <div>
              <h5 className="font-semibold text-gray-800 mb-2">Shared Ideas:</h5>
              <ul className="list-disc list-inside text-gray-700">
                {currentPresenter.sharedIdeas.map((idea, index) => (
                  <li key={index}>{idea}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-gray-500 italic">Waiting for {currentPresenter.name} to select and share ideas...</p>
          )}
        </div>
      ) : (
        <p className="text-gray-500 italic">No current presenter. Host needs to advance the round.</p>
      )}

      {isMyTurnToPresent && (
        <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
          <h4 className="text-xl font-semibold text-yellow-800 mb-3">It's Your Turn to Present!</h4>
          <p className="text-yellow-700 mb-4">
            Select up to 3 of your ideas from Round 1 that best align with your persona and constraint.
          </p>
          {shareError && <p className="text-red-500 text-sm mt-1 mb-2">{shareError}</p>}
          <div className="space-y-2 mb-4">
            {currentGame.players[currentUserId]?.ideas?.map((idea, index) => (
              <label key={index} className="flex items-center bg-gray-50 p-3 rounded-md border border-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIdeasToShare.includes(idea)}
                  onChange={() => handleIdeaSelection(idea)}
                  className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                />
                <span className="ml-3 text-gray-700 text-sm">{idea}</span>
              </label>
            ))}
          </div>
          <button
            onClick={saveSharedIdeas}
            className="bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          >
            Save Selected Ideas
          </button>
          <p className="text-gray-500 text-sm mt-2">Selected: {selectedIdeasToShare.length}/3</p>
        </div>
      )}

    </div>
  );
};

const ConceptRound = ({ currentGame, currentUserId, db, appId, isHost }) => {
  const [unifiedConcept, setUnifiedConcept] = useState(currentGame.unifiedConcept || '');
  const [conceptSaveError, setConceptSaveError] = useState('');
  const [critiqueLoading, setCritiqueLoading] = useState(false);
  const [critiqueError, setCritiqueError] = useState('');
  const [aiCritique, setAiCritique] = useState('');
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (currentGame.status !== 'round3') return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(async () => {
      if (unifiedConcept !== (currentGame.unifiedConcept || '')) {
        try {
          const gameRef = doc(db, `artifacts/${appId}/public/data/games`, currentGame.gameId);
          await updateDoc(gameRef, { unifiedConcept: unifiedConcept });
          setConceptSaveError('');
        } catch (e) {
          console.error("Error saving unified concept:", e);
          setConceptSaveError(`Failed to save concept: ${e.message}`);
        }
      }
    }, 500);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [unifiedConcept, currentGame.gameId, db, appId, currentGame.unifiedConcept, currentGame.status]);

  useEffect(() => {
    setUnifiedConcept(currentGame.unifiedConcept || '');
  }, [currentGame.unifiedConcept]);

  const getConceptCritique = async () => {
    if (!unifiedConcept.trim()) {
      setCritiqueError('Please enter a concept to critique.');
      return;
    }
    setCritiqueLoading(true);
    setCritiqueError('');
    setAiCritique('');

    try {
      const allPlayerDetails = Object.values(currentGame.players).map(p => {
        return `Player ${p.name}: Persona - ${p.persona}, Constraint - ${p.constraint}`;
      }).join('\n');

      const prompt = `You are an expert product design evaluator. Evaluate the following unified product concept for the design problem below.
**Design Problem:** ${currentGame.problem}
**Unified Product Concept:** ${unifiedConcept}
**Player Roles & Constraints:**
${allPlayerDetails}

Provide constructive feedback on the 'Unified Product Concept', identify potential areas of conflict or inconsistency between the concept and the given player personas/constraints, and suggest 1-2 improvements. Present the output concisely.`;

      let chatHistory = [];
      chatHistory.push({ role: "user", parts: [{ text: prompt }] });
      const payload = { contents: chatHistory };
      const apiKey = process.env.REACT_APP_GEMINI_API_KEY;
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Gemini API error: ${errorData.error.message || response.statusText}`);
      }

      const result = await response.json();
      if (result.candidates && result.candidates.length > 0 &&
        result.candidates[0].content && result.candidates[0].content.parts &&
        result.candidates[0].content.parts.length > 0) {
        const text = result.candidates[0].content.parts[0].text;
        setAiCritique(text);
      } else {
        setCritiqueError("No critique could be generated. Please try again or refine the concept.");
      }
    } catch (e) {
      console.error("Error getting concept critique with Gemini:", e);
      setCritiqueError(`Failed to get critique: ${e.message}`);
    } finally {
      setCritiqueLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-xl border border-gray-200">
      <h3 className="text-2xl font-bold text-indigo-700 mb-4">Round 3: Collaborative Concepting</h3>
      <p className="text-gray-700 mb-4">
        As a team, collaboratively create a single, unified product concept.
        Incorporate elements from the diverse perspectives shared in Round 2.
      </p>

      <div className="mb-4">
        <label htmlFor="unifiedConcept" className="block text-gray-700 text-sm font-semibold mb-2">Unified Product Concept:</label>
        <textarea
          id="unifiedConcept"
          value={unifiedConcept}
          onChange={(e) => setUnifiedConcept(e.target.value)}
          placeholder="Start writing your collaborative concept here..."
          rows="10"
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 shadow-sm resize-y"
        ></textarea>
        {conceptSaveError && <p className="text-red-500 text-sm mt-1">{conceptSaveError}</p>}
        <p className="text-gray-500 text-xs mt-2">Your changes are automatically saved.</p>
        <button
          onClick={getConceptCritique}
          className={`mt-3 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105 ${critiqueLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
          disabled={critiqueLoading || !unifiedConcept.trim()}
        >
          {critiqueLoading ? 'Critiquing...' : '✨ Critique Concept'}
        </button>
      </div>

      {critiqueError && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-sm mb-4" role="alert">{critiqueError}</div>}
      {aiCritique && (
        <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h4 className="text-lg font-semibold text-blue-800 mb-2">AI Concept Critique:</h4>
          <p className="text-gray-800 whitespace-pre-wrap">{aiCritique}</p>
        </div>
      )}

      <h4 className="text-xl font-semibold text-gray-800 mt-6 mb-3">All Shared Ideas (from Round 2):</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.values(currentGame.players).filter(p => p.sharedIdeas && p.sharedIdeas.length > 0).map((player) => (
          <div key={player.name} className="bg-gray-50 p-4 rounded-md border border-gray-200">
            <p className="font-semibold text-gray-800 mb-1">{player.name}'s Ideas:</p>
            <ul className="list-disc list-inside text-gray-700 text-sm">
              {player.sharedIdeas.map((idea, index) => (
                <li key={index}>{idea}</li>
              ))}
            </ul>
            <p className="text-xs text-gray-500 mt-1">Persona: {player.persona}</p>
            <p className="text-xs text-gray-500">Constraint: {player.constraint}</p>
          </div>
        ))}
      </div>
      {Object.values(currentGame.players).filter(p => p.sharedIdeas && p.sharedIdeas.length > 0).length === 0 && (
        <p className="text-gray-500 italic">No ideas were shared in Round 2 yet.</p>
      )}
    </div>
  );
};

const FinishedGame = ({ currentGame, onRestartGame, onExitGame, isHost }) => {
  return (
    <div className="bg-white p-6 rounded-lg shadow-xl border border-gray-200 text-center">
      <h3 className="text-3xl font-bold text-green-700 mb-4">Game Over!</h3>
      <p className="text-gray-700 mb-6">Congratulations on completing "The Problem Prism"!</p>

      <div className="mb-6 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
        <h4 className="text-xl font-semibold text-indigo-800 mb-2">Final Unified Product Concept:</h4>
        <div className="bg-white p-4 rounded-md border border-gray-300 text-left text-gray-800 whitespace-pre-wrap">
          {currentGame.unifiedConcept || "No unified concept was created."}
        </div>
      </div>

      <h4 className="text-xl font-semibold text-gray-800 mb-3">All Player Contributions:</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.values(currentGame.players).map((player) => (
          <div key={player.name} className="bg-gray-50 p-4 rounded-md border border-gray-200 text-left">
            <p className="font-bold text-indigo-600 mb-1">{player.name} {player.isHost && '(Host)'}</p>
            <p className="text-gray-700 text-sm">**Persona:** {player.persona}</p>
            <p className="text-gray-700 text-sm mb-2">**Constraint:** {player.constraint}</p>
            <h5 className="font-semibold text-gray-800 text-sm mb-1">Ideas Brainstormed:</h5>
            <ul className="list-disc list-inside text-gray-600 text-xs mb-2">
              {player.ideas.length > 0 ? player.ideas.map((idea, idx) => <li key={idx}>{idea}</li>) : <li>No ideas.</li>}
            </ul>
            <h5 className="font-semibold text-gray-800 text-sm mb-1">Ideas Shared:</h5>
            <ul className="list-disc list-inside text-gray-600 text-xs">
              {player.sharedIdeas.length > 0 ? player.sharedIdeas.map((idea, idx) => <li key={idx}>{idea}</li>) : <li>No ideas shared.</li>}
            </ul>
          </div>
        ))}
      </div>
      
      {/* Action Buttons */}
      <div className="flex flex-wrap justify-center gap-4 mt-8">
        {isHost && (
          <button
            onClick={onRestartGame}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          >
            🔄 Restart Game with New Conditions
          </button>
        )}
        
        <button
          onClick={onExitGame}
          className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
        >
          🚪 Exit to Main Menu
        </button>
      </div>
      
      <p className="mt-6 text-gray-600 italic">Thank you for playing!</p>
    </div>
  );
};

const TimerControls = ({ currentGame, startTimer, loading }) => {
  const [customMinutes, setCustomMinutes] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  const getDefaultTime = () => {
    switch (currentGame.status) {
      case 'round1': return 10;
      case 'round2': return 2;
      case 'round3': return 20;
      default: return 5;
    }
  };

  const handleCustomTimer = () => {
    const minutes = parseInt(customMinutes);
    if (minutes && minutes > 0 && minutes <= 120) {
      startTimer(minutes);
      setCustomMinutes('');
      setShowCustomInput(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <button
        onClick={() => startTimer()}
        className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
        disabled={loading}
      >
        Start Timer ({getDefaultTime()}m)
      </button>
      
      {!showCustomInput ? (
        <button
          onClick={() => setShowCustomInput(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          disabled={loading}
        >
          Custom
        </button>
      ) : (
        <div className="flex gap-2 items-center">
          <input
            type="number"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            placeholder="Min"
            min="1"
            max="120"
            className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
          />
          <button
            onClick={handleCustomTimer}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-3 rounded text-sm transition-all duration-200 transform hover:scale-105"
            disabled={loading || !customMinutes}
          >
            Set
          </button>
          <button
            onClick={() => {
              setShowCustomInput(false);
              setCustomMinutes('');
            }}
            className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-3 rounded text-sm transition-all duration-200 transform hover:scale-105"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};

const ConfirmModal = ({ message, onConfirm, onCancel }) => (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
    <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full text-center border border-gray-200">
      <p className="text-lg font-semibold text-gray-800 mb-6">{message}</p>
      <div className="flex justify-center space-x-4">
        <button
          onClick={onConfirm}
          className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200"
        >
          Confirm
        </button>
        <button
          onClick={onCancel}
          className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-5 rounded-lg shadow-md transition-all duration-200"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
);

export default App;
