package pl.edu.agh.backend.survey;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface SurveyAnswerRepository extends JpaRepository<SurveyAnswer, UUID> {

    @EntityGraph(attributePaths = {"submission", "submission.answers"})
    List<SurveyAnswer> findAllByQuestionIdIn(Collection<UUID> questionIds);
}
