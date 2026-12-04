import { useEffect, useState } from "react";
import {
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Flex,
  Button,
  Heading,
  Text,
  Spinner,
} from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { useCustomToast } from "@/hooks";
import { lessonService } from "@/components/dashboard/service";
import Wrapper from "@/share/organisms/Wrapper";
import { ICONS } from "@/helper/icons";

function LessonList() {
  const navigate = useNavigate();
  const toast = useCustomToast();
  const [data, setData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const loadLessons = async () => {
    setIsLoading(true);
    setError("");
    try {
      const res = await lessonService.getLessonsApi();
      if (res.status === 200 && res.data?.status === "success") {
        setData(res.data.data || []);
      } else {
        setError(res.data?.message || "Failed to load lessons");
      }
    } catch (err) {
      setError((err as Error).message || "Failed to load lessons");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLessons();
  }, []);

  const handleEdit = (lesson: any) => {
    navigate(`/dashboard/lesson/edit?lesson_id=${lesson.lesson_id}`, {
      state: { lesson },
    });
  };

  const handleView = (lesson: any) => {
    navigate(`/dashboard/lesson/view?lesson_id=${lesson.lesson_id}`, {
      state: { lesson },
    });
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this lesson?")) {
      try {
        const res = await lessonService.deleteLessonApi(id);
        if (res.status === 200) {
          toast.success("Lesson deleted successfully");
          loadLessons();
        } else {
          toast.error(res.data?.message || "Failed to delete lesson");
        }
      } catch (err) {
        toast.error(
          (err as Error).message || "An error occurred while deleting the lesson"
        );
      }
    }
  };

  return (
    <Wrapper>
      <Flex direction={"column"} gap={4} m={"24px 0"}>
        <Flex justifyContent={"space-between"}>
          <Heading size="lg" mb={4}>
            Lessons List
          </Heading>
          <Button
            onClick={() => navigate("/dashboard/lesson/edit")}
            variant="secondary"
          >
            New Lesson
          </Button>
        </Flex>

        {isLoading ? (
          <Flex justify="center" p={8}>
            <Spinner size="xl" />
          </Flex>
        ) : error ? (
          <Text color="error.500">{error}</Text>
        ) : !data || data.length === 0 ? (
          <Text>No lessons found.</Text>
        ) : (
          <TableContainer
            overflowX="auto"
            borderRadius="md"
            border="1px solid"
            borderColor="mono.700"
            sx={{
              scrollBehavior: "smooth",
              "&::-webkit-scrollbar": {
                height: "8px",
              },
              "&::-webkit-scrollbar-track": {
                background: "mono.800",
              },
              "&::-webkit-scrollbar-thumb": {
                background: "mono.600",
                borderRadius: "4px",
              },
            }}
          >
            <Table variant="simple" size="md">
              <Thead bg="mono.900">
                <Tr>
                  <Th
                    position="sticky"
                    left={0}
                    zIndex={2}
                    bg="mono.900"
                    boxShadow="2px 0 2px -1px rgba(255,255,255,0.15)"
                    color="mono.100"
                  >
                    Lesson ID
                  </Th>
                  <Th color="mono.100">Lesson No.</Th>
                  <Th color="mono.100">Topic</Th>
                  <Th color="mono.100">Lesson</Th>
                  <Th color="mono.100">Date</Th>
                  <Th color="mono.100" textAlign="center">
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {data.map((item: any) => (
                  <Tr
                    key={item.lesson_id}
                    role="group"
                    cursor="pointer"
                    _hover={{ bg: "mono.700" }}
                    onClick={() => handleView(item)}
                  >
                    <Td
                      position="sticky"
                      left={0}
                      zIndex={1}
                      _groupHover={{ bg: "mono.700" }}
                      boxShadow="2px 0 2px -1px rgba(255,255,255,0.15)"
                      fontWeight="bold"
                    >
                      {item.lesson_id}
                    </Td>
                    <Td fontWeight="semibold">
                      {item.lesson_number !== undefined && item.lesson_number !== null
                        ? item.lesson_number
                        : "-"}
                    </Td>
                    <Td maxW="240px" isTruncated>
                      {item.topic}
                    </Td>
                    <Td maxW="300px" isTruncated>
                      {item.lesson}
                    </Td>
                    <Td>
                      {item.date
                        ? new Date(item.date).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "-"}
                    </Td>
                    <Td>
                      <Flex
                        gap={2}
                        justify="center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          size="md"
                          p={0}
                          variant="primary"
                          onClick={() => handleView(item)}
                        >
                          <ICONS.View size={"20px"} />
                        </Button>
                        <Button
                          size="md"
                          variant="secondary"
                          onClick={() => handleEdit(item)}
                        >
                          <ICONS.Edit size={"20px"} />
                        </Button>
                        <Button
                          size="md"
                          variant="error"
                          onClick={() => handleDelete(item.lesson_id)}
                        >
                          <ICONS.Delete size={"20px"} />
                        </Button>
                      </Flex>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Flex>
    </Wrapper>
  );
}

export default LessonList;
