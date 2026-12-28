package com.ittools.homework;

import com.ittools.homework.service.MpAgentService;
import com.ittools.platform.storage.FileStorageService;
import com.ittools.platform.web.ApiResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.context.request.async.DeferredResult;
import java.nio.file.Path;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class MpAgentAsyncTest {
    @TempDir Path dir;

    private MpAgentService service() {
        FileStorageService storage = mock(FileStorageService.class);
        when(storage.root()).thenReturn(dir);
        return new MpAgentService(storage);
    }

    private DeferredResult<ApiResponse<Map<String,Object>>> poll(MpAgentService service, String ip) {
        return service.poll(ip,"old",true,"COM5",null,null,20);
    }

    @Test void fiveHundredPendingAndOneDelivery() {
        MpAgentService service = service();
        for (int i=0;i<500;i++) assertThat(poll(service,"pc"+i).hasResult()).isFalse();
        assertThat(service.metrics()).containsEntry("agentWaiting",500);
        DeferredResult<?> first = poll(service,"other");
        DeferredResult<?> latest = poll(service,"other");
        assertThat(service.metrics()).containsEntry("agentDuplicates",1);
        assertThat(service.submit("other",1L,"abc")).containsEntry("status","QUEUED");
        assertThat(latest.hasResult()).isTrue();
        assertThat(first.hasResult()).isFalse();
        assertThat(service.metrics()).containsEntry("agentWaiting",500);
    }

    @Test void timeoutRaceAndCancellation() {
        MpAgentService service = service();
        poll(service,"a").setResult(ApiResponse.ok(null));
        String id=(String)service.submit("a",1L,"abc").get("id");
        assertThat(service.job("a",1L,id,0)).containsEntry("status","QUEUED");
        assertThat(poll(service,"a").hasResult()).isTrue();
        assertThat(service.job("a",1L,id,0)).containsEntry("status","TAKEN");
        service.submit("a",1L,"new");
        service.cancelQueued("a");
        DeferredResult<?> result=service.poll("a",null,true,null,null,null,0);
        assertThat(((ApiResponse<?>)result.getResult()).getData().toString()).doesNotContain("job=");
    }
}
