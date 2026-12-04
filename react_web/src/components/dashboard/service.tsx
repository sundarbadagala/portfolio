import { apiHandler } from "@/utils/apiHandler/service";
import * as endpoints from "@/helper/endpoints";

export const blogsService = (() => {
  return {
    async getBlogsApi() {
      return await apiHandler.get(endpoints.GET_BLOGS);
    },
    async getBlogApi(contentId: string) {
      return await apiHandler.get(`${endpoints.GET_BLOGS}/${contentId}`);
    },
    async getTagsApi() {
      return await apiHandler.get(endpoints.GET_TAGS);
    },
    async getNewsApi() {
      return await apiHandler.get(endpoints.GET_NEWS);
    },
    async getAllTags() {
      return await apiHandler.get(endpoints.GET_ALL_TAGS);
    },
    async getGroupByTags() {
      return await apiHandler.get(endpoints.GET_GROUPBY_TAGS);
    },
    async deleteBlogApi(id: string) {
      return await apiHandler.delete(`${endpoints.GET_BLOGS}/${id}`, { payload: { id } });
    },
    async updateBlogApi(id: string, payload: any) {
      return await apiHandler.put(`${endpoints.GET_BLOGS}/${id}`, { payload });
    },
    async postBlogApi(payload: any) {
      return await apiHandler.post(`${endpoints.GET_BLOGS}`, { payload });
    },
  };
})();

export const QandAService = (() => {
  return {
    async getQandAsApi() {
      return await apiHandler.get(endpoints.POST_QANDA);
    },
    async getQandAApi(id: string) {
      return await apiHandler.get(`${endpoints.POST_QANDA}/${id}`);
    },
    async postQandAAPi(payload: any) {
      return await apiHandler.post(endpoints.POST_QANDA, { payload });
    },
    async updateQandAAPi(id: string, payload: any) {
      return await apiHandler.put(`${endpoints.POST_QANDA}/${id}`, { payload });
    },
    async deleteQandAApi(id: string) {
      return await apiHandler.delete(`${endpoints.POST_QANDA}/${id}`, { payload: { id } });
    },
    async getCategoriesApi() {
      return await apiHandler.get(`${endpoints.POST_QANDA}/categories`);
    },
    async getSubCategoriesApi() {
      return await apiHandler.get(`${endpoints.POST_QANDA}/subcategories`);
    },
  };
})();

export const lessonService = (() => {
  return {
    async getLessonsApi() {
      return await apiHandler.get(endpoints.POST_LESSON);
    },
    async getLessonsByTopicApi({ topic_id, topic }: { topic_id?: string; topic?: string }) {
      if (topic_id) {
        return await apiHandler.get(
          `${endpoints.POST_LESSON}/topics/${encodeURIComponent(topic_id)}/lessons`
        );
      }
      return await apiHandler.get(
        `${endpoints.POST_LESSON}/by-topic?topic=${encodeURIComponent(topic || "")}`
      );
    },
    async getLessonApi(id: string) {
      return await apiHandler.get(`${endpoints.POST_LESSON}/${id}`);
    },
    async getTopicsApi() {
      return await apiHandler.get(`${endpoints.POST_LESSON}/topics`);
    },
    async getLessonsListApi() {
      return await apiHandler.get(`${endpoints.POST_LESSON}/lessons`);
    },
    async postLessonApi(payload: any) {
      return await apiHandler.post(endpoints.POST_LESSON, { payload });
    },
    async updateLessonApi(id: string, payload: any) {
      return await apiHandler.put(`${endpoints.POST_LESSON}/${id}`, { payload });
    },
    async deleteLessonApi(id: string) {
      return await apiHandler.delete(`${endpoints.POST_LESSON}/${id}`, { payload: { id } });
    },
  };
})();
