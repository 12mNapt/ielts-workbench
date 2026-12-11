import { useParams } from '@tanstack/react-router'
import { ReviewView } from '@/features/review/ReviewView'

export function ReadingReviewPage() {
  const { testId, attemptId } = useParams({ from: '/reading/$testId/review/$attemptId' })
  return <ReviewView subject="reading" testId={testId} attemptId={attemptId} />
}
