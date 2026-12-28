/**
 * Tools that hand work to a run of its own, or to a background process. A plan step's reply that used
 * one has already put the next move in front of the user (the run's or the
 * process's report), so it ends the step without the plan's card.
 */
const PlanWorkStartingTools = ["start_task", "delegate_task", "ask_bot", "hand_over_task", "start_process"];

export default PlanWorkStartingTools;