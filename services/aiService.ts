// aiService.ts - 通用AI服务，用于处理各种AI API调用

export interface ApiConfig {
  apiKey: string;
  baseUrl: string;
  headers?: Record<string, string>;
}

export interface VideoGenerationRequest {
  model: string;
  prompt: string;
  image?: {
    imageBytes: string;
    mimeType: string;
  };
  config: {
    numberOfVideos: number;
    resolution: string;
    aspectRatio: string;
  };
}

export interface VideoGenerationResponse {
  name?: string; // Operation name for polling
  operation?: string; // Alternative field name
  uri?: string;
  videoUri?: string;
  generatedVideos?: Array<{
    video: {
      uri: string;
    };
  }>;
  done?: boolean;
  status?: string;
}

/**
 * 通用AI API调用函数
 * @param endpoint API端点
 * @param requestData 请求数据
 * @param config API配置
 * @returns Promise<any>
 */
export const callGenericApi = async (
  endpoint: string,
  requestData: any,
  config: ApiConfig
): Promise<any> => {
  const { apiKey, baseUrl, headers = {} } = config;
  
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      ...headers
    },
    body: JSON.stringify(requestData)
  });

  if (!response.ok) {
    throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

/**
 * 获取操作状态
 * @param operationName 操作名称
 * @param config API配置
 * @returns Promise<VideoGenerationResponse>
 */
export const getOperationStatus = async (
  operationName: string,
  config: ApiConfig
): Promise<VideoGenerationResponse> => {
  const { apiKey, baseUrl, headers = {} } = config;
  
  const response = await fetch(`${baseUrl}/operations/${operationName}`, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      ...headers
    }
  });

  if (!response.ok) {
    throw new Error(`获取操作状态失败: ${response.status}`);
  }

  return await response.json();
};

/**
 * 上传文件到AI服务
 * @param file 文件
 * @param config API配置
 * @returns Promise<string> 文件ID或URL
 */
export const uploadFile = async (
  file: File,
  config: ApiConfig
): Promise<string> => {
  const { apiKey, baseUrl, headers = {} } = config;
  
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${baseUrl}/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      ...headers
    },
    body: formData
  });

  if (!response.ok) {
    throw new Error(`文件上传失败: ${response.status}`);
  }

  const result = await response.json();
  return result.fileId || result.url;
};