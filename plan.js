/*
  ============================================================
  THE TRAINING PLAN  (this is the file you edit)
  ============================================================
  She cannot change anything here from inside the app.

  RIGHT NOW THESE ARE PLACEHOLDER EXERCISES. When you put in the real
  plan, give new exercises new ids and change isSample to false.

  Each exercise is one line that looks like this:

    { id: "goblet-squat", name: "Goblet squat", sets: 3, reps: "10", step: 5 },

    id    A permanent nickname. Her weight history is filed under it.
          Make it unique, and NEVER change it once she has used it.
          (You can safely change the name, sets or reps.)
          New exercise = new id.
    name  What she sees.
    sets  A number.
    reps  Text in quotes, so "10", "8-10" or "10 each leg" all work.
    step  How many lb the + and - buttons change the weight by.

  The buttons in the app appear in the same order as the list below.
  Each button also has a permanent id (like "lower-a"): rename it
  freely, but don't change its id. A rest button is one line with
  rest: true and no exercises.

  Tips: keep the quotes around text, and keep the comma
  at the end of each line.
*/

const PLAN = {
  // true shows a "placeholder exercises" note in the app.
  isSample: false,

  days: [
    {
      id: "lower-a",
      name: "Lower A",
      exercises: [
        { id: "hip-thrust",          name: "Hip Thrust",            sets: 3, reps: "8-10",          step: 5 },
        { id: "bulgarian-split-squats",     name: "Bulgarian Split Squat",       sets: 2, reps: "10-12",        step: 5 },
        { id: "bstance-rdl",               name: "B-Stance RDL",        sets: 3, reps: "10 each leg", step: 5 },
        { id: "calf-raise",   name: "Calf Raise",     sets: 3, reps: "8-10",          step: 5 },
      ],
    },
    {
      id: "upper-a",
      name: "Upper A",
      exercises: [
        { id: "db-shoulder-press",        name: "Dumbbell Shoulder Press",    sets: 3, reps: "8",        step: 5 },
        { id: "lat-raise",          name: "Lat Raise",            sets: 3, reps: "8-10",          step: 5 },
        { id: "cable-pulldown",     name: "Cable Straight Arm Pulldown", sets: 4, reps: "12",          step: 2.5 },
        { id: "cable-delt-fly",      name: "Single Cable Rear Delt Fly",        sets: 3, reps: "10",          step: 5 },
      ],
    },
    { id: "rest-1", name: "Rest", rest: true },
    {
      id: "glutes",
      name: "Glutes",
      exercises: [
        { id: "seated hip abduction",      name: "Seated Hip Abduction",  sets: 3, reps: "15",          step: 5 },
        { id: "hip-thrust",        name: "Hip Thrust",    sets: 4, reps: "10", step: 5 },
        { id: "single-leg-press",             name: "Single Leg Press",               sets: 3, reps: "8-10",          step: 2.5 },
        { id: "glute-kickback",          name: "Glute Kickback",            sets: 3, reps: "8-10", step: 2.5 },
      ],
    },
    {
      id: "upper-b",
      name: "Upper B",
      exercises: [
        { id: "cg-lat-pulldown",      name: "Close Grip Lat Pulldown",  sets: 3, reps: "8-10",          step: 5 },
        { id: "cable-seated-row",        name: "Cable Low Seated Row",    sets: 3, reps: "10-12", step: 5 },
        { id: "cable-front-raise",             name: "Cable Front Raise",               sets: 3, reps: "12",          step: 2.5 },
        { id: "seated-face-pull",          name: "Seated Face Pull",            sets: 3, reps: "10-15", step: 2.5 },
      ],
    },
    {
      id: "lower-b",
      name: "Lower B",
      exercises: [
        { id: "leg-press",           name: "Leg Press",             sets: 3, reps: "8",           step: 5 },
        { id: "reverse-lunge", name: "Smith Machine Reverse Lunge",   sets: 3, reps: "10",  step: 5 },
        { id: "leg-curl",    name: "Leg Curl",               sets: 2, reps: "12", step: 5 },
        { id: "goblet-squats",          name: "Heel Elevated Goblet Squat",            sets: 3, reps: "8-10",        step: 5 },
      ],
    },
    { id: "rest-2", name: "Rest", rest: true },
  ],

  // How many of each she is aiming for every week (Monday to Sunday).
  targets: { lift: 5, cardio: 6, rest: 1 },
};
