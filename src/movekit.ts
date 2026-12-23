/** Boxing-relevant rows copied from the MoveKit Exercise Database (CC BY 4.0). MET values are the dataset's estimates. */
export interface MoveKitExercise {
  id: string;
  slug: string;
  name: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  movementPattern: string[];
  difficulty: string;
  met: number;
  mechanic: string | null;
  forceType: string;
}

export const MOVEKIT: MoveKitExercise[] = [
  {
    id: "349",
    slug: "shadow-boxing",
    name: "Shadow Boxing",
    primaryMuscles: ["Shoulders", "Triceps"],
    secondaryMuscles: ["Core", "Chest", "Biceps", "Forearms", "Trapezius"],
    equipment: ["Bodyweight"],
    movementPattern: ["Cardio"],
    difficulty: "beginner",
    met: 6.5,
    mechanic: null,
    forceType: "other",
  },
  {
    id: "296",
    slug: "jump-rope",
    name: "Jump Rope",
    primaryMuscles: ["Calves"],
    secondaryMuscles: ["Quadriceps", "Shoulders", "Core"],
    equipment: ["Bodyweight"],
    movementPattern: ["Cardio", "Plyometric"],
    difficulty: "beginner",
    met: 8,
    mechanic: "compound",
    forceType: "push",
  },
  {
    id: "572",
    slug: "medicine-ball-throw",
    name: "MB Throw",
    primaryMuscles: ["Chest", "Triceps"],
    secondaryMuscles: ["Shoulders", "Core", "Forearms"],
    equipment: ["Medicine Ball", "Wall"],
    movementPattern: ["Push", "Plyometric"],
    difficulty: "intermediate",
    met: 7.5,
    mechanic: "compound",
    forceType: "push",
  },
  {
    id: "703",
    slug: "medicine-ball-slam",
    name: "Medicine Ball Slam",
    primaryMuscles: ["Core", "Shoulders"],
    secondaryMuscles: ["Back", "Quadriceps", "Glutes"],
    equipment: ["Medicine Ball"],
    movementPattern: ["Plyometric"],
    difficulty: "intermediate",
    met: 7.5,
    mechanic: "compound",
    forceType: "push",
  },
  {
    id: "59",
    slug: "burpee",
    name: "Burpee",
    primaryMuscles: ["Core", "Chest"],
    secondaryMuscles: ["Quadriceps"],
    equipment: ["Bodyweight"],
    movementPattern: ["Cardio"],
    difficulty: "intermediate",
    met: 8,
    mechanic: "compound",
    forceType: "other",
  },
];

export function movekitBySlug(slug: string): MoveKitExercise | undefined {
  return MOVEKIT.find((e) => e.slug === slug);
}
